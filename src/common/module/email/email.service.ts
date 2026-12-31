import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { I18nContext, I18nService } from "@nestjs/i18n";
import { randomInt } from "node:crypto";
import nodemailer, { type Attachment, type Transporter } from "nodemailer";
import { EmailSubjectEnum } from "../enum/email.enum.js";
import { EventsEnum } from "../enum/events.enum.js";
import { ProviderEnum } from "../enum/user.enum.js";
import { emailEvent } from "../events/email.event.js";
import { TooManyRequestsException } from "../exceptions/domain.exception.js";
import {
  EmailTemplateInput,
  IEmailLayout,
  INewUserEmailData,
  IOtpEmailData,
  IUserEmail,
  OtpEmailSubject,
} from "../interface/sendEmail.interface.js";
import { SecurityService } from "../module/security/security.service.js";
import { CacheService } from "../module/cache/cache.service.js";

@Injectable()
export class EmailService {
  private readonly _transporter: Transporter;
  private readonly _APP_EMAIL!: string;

  constructor(
    private readonly _configService: ConfigService,
    private readonly _securityService: SecurityService,
    private readonly _cacheService: CacheService,
    private readonly _i18n: I18nService,
    private readonly _i18nContext: I18nContext,
  ) {
    this._APP_EMAIL = this._configService.get<string>("APP_EMAIL") as string;

    this._transporter = nodemailer.createTransport({
      service: "gmail",
      secure: true,

      auth: {
        user: this._APP_EMAIL,
        pass: this._configService.get<string>("APP_PASSWORD") as string,
      },
    });
  }

  // ------------------------------------------------ REDIS KEYS --------------------------------------------------- //
  userEmailKey({ email, subject }: IUserEmail): string {
    return `User::${email}::${subject}_OTP`;
  }

  userOtpTrialsKey({ email, subject }: IUserEmail): string {
    return `${this.userEmailKey({ email, subject })}::Trials`;
  }

  private _userOtpAttemptsKey({ email, subject }: IUserEmail): string {
    return `${this.userEmailKey({ email, subject })}::Attempts`;
  }

  private _createOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private _subjectKey = {
    [EmailSubjectEnum.CONFIRM_EMAIL]: "email.subject.confirmEmail",
    [EmailSubjectEnum.TWO_STEP_VERIFICATION]:
      "email.subject.twoStepVerification",
    [EmailSubjectEnum.FORGOT_PASSWORD]: "email.subject.forgotPassword",
    [EmailSubjectEnum.NEW_USER_REGISTERED]: "email.subject.newUserRegistered",
  } as const;

  emailLayout({ content }: IEmailLayout) {
    const dir = this._i18nContext.locale === "ar" ? "rtl" : "ltr";

    return `<!DOCTYPE html>
                  <html dir="${dir}">
                  <head>
                      <link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/font-awesome/4.7.0/css/font-awesome.min.css"></head>
                  <style type="text/css">
                  body{background-color: #F3F4F6;margin: 0px;font-family: 'Courier New', Courier, monospace;}
                  </style>
                  <body style="margin:0px;">
                  <table border="0" width="50%" style="margin:auto;padding:0;background-color: #fff;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;">
                  <tr>
                  <td style="background-color:#0F172A;padding:24px 0;text-align:center;">
                  <h1 style="margin:0;color:#fff;font-size:22px;">${this._configService.get<string>("APPLICATION_NAME")}</h1>
                  </td>
                  </tr>
                  <tr>
                  <td>
                  <table border="0" cellpadding="0" cellspacing="0" style="text-align:center;width:100%;background-color: #fff;">
                  ${content}
                  </table>
                  </td>
                  </tr>
                  <tr>
                  <td>
                  <table border="0" width="100%" style="border-radius: 5px;text-align: center;">
                  <tr>
                  <td>
                  <h3 style="margin-top:5px; color:#000">${this._i18n.t("email.stayInTouch")}</h3>
                  </td>
                  </tr>
                  <tr>
                  <td>
                  <div style="margin-top:10px;">

                  <a href="${this._configService.get<string>("FACEBOOK")}" style="text-decoration: none;"><span class="twit" style="padding:10px 9px;color:#fff;border-radius:50%;">
                  <img src="https://res.cloudinary.com/ddajommsw/image/upload/v1670703402/Group35062_erj5dx.png" width="50px" hight="50px"></span></a>

                  <a href="${this._configService.get<string>("INSTAGRAM")}" style="text-decoration: none;"><span class="twit" style="padding:10px 9px;color:#fff;border-radius:50%;">
                  <img src="https://res.cloudinary.com/ddajommsw/image/upload/v1670703402/Group35063_zottpo.png" width="50px" hight="50px"></span>
                  </a>

                  <a href="${this._configService.get<string>("TWITTER")}" style="text-decoration: none;"><span class="twit" style="padding:10px 9px;;color:#fff;border-radius:50%;">
                  <img src="https://res.cloudinary.com/ddajommsw/image/upload/v1670703402/Group_35064_i8qtfd.png" width="50px" hight="50px"></span>
                  </a>

                  </div>
                  </td>
                  </tr>
                  </table>
                  </td>
                  </tr>
                  </table>
                  </body>
                  </html>`;
  }

  buildNewUserEmail({ user }: INewUserEmailData) {
    // provider is saved as a number (0, 1) → show its name (SYSTEM, GOOGLE)
    const provider = ProviderEnum[user.provider];

    const row = (labelKey: string, value: string = "-") => `<tr>
                <td style="padding:8px 0;color:#6B7280;font-size:14px;">${labelKey}</td>
                <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:bold;">${value}</td>
                </tr>`;

    return this.emailLayout({
      content: `<tr>
                <td style="padding:40px 40px 0 40px;">
                <h2 style="margin:0;color:#111827;font-size:22px;">${this._i18n.t("email.subject.newUserRegistered")}</h2>
                <p style="margin:12px 0 0 0;color:#6B7280;font-size:14px;">${this._i18n.t("email.newUser.body")}</p>
                </td>
                </tr>
                <tr>
                <td style="padding:24px 40px 40px 40px;">
                <table border="0" width="100%" style="background-color:#F3F4F6;border-radius:6px;padding:12px 20px;">
                ${row(this._i18n.t("email.newUser.username"), user.username)}
                ${row(this._i18n.t("email.newUser.email"), user.email)}
                ${row(this._i18n.t("email.newUser.provider"), provider)}
                ${row(this._i18n.t("email.newUser.joinedAt"), user.createdAt?.toUTCString())}
                </table>
                </td>
                </tr>`,
    });
  }

  buildOtpEmail({ subject, code, expiresIn }: IOtpEmailData) {
    const title = this._i18n.t(this._subjectKey[subject]);
    // count picks the plural form (1 minute / 2 minutes), minutes is the bold number shown
    const expiresInText = this._i18n.t("email.otp.expiresIn", {
      args: { count: expiresIn, minutes: `<b>${expiresIn}</b>` },
    });

    return this.emailLayout({
      content: `<tr>
                  <td style="padding:40px 40px 0 40px;">
                  <h2 style="margin:0;color:#111827;font-size:22px;">${title}</h2>
                  <p style="margin:12px 0 0 0;color:#6B7280;font-size:14px;">${this._i18n.t("email.otp.yourCode")}</p>
                  </td>
                  </tr>
                  <tr>
                  <td style="padding:24px 40px 0 40px;">
                  <p style="margin:0;background-color:#F3F4F6;border-radius:6px;padding:18px 20px;color:#111827;font-size:28px;font-weight:bold;letter-spacing:10px;">${code}</p>
                  </td>
                  </tr>
                  <tr>
                  <td style="padding:20px 40px 0 40px;">
                  <p style="margin:0;color:#374151;font-size:14px;">${expiresInText}</p>
                  </td>
                  </tr>
                  <tr>
                  <td style="padding:16px 40px 40px 40px;">
                  <p style="margin:0;color:#9CA3AF;font-size:13px;">${this._i18n.t("email.otp.disclaimer")}</p>
                  </td>
                  </tr>`,
    });
  }

  // ------------------------------------------------ SEND EMAIL --------------------------------------------------- //
  async sendEmail({
    to,
    cc,
    bcc,
    subject,
    text,
    html,
    attachments = [],
  }: {
    to?: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    subject: EmailSubjectEnum;
    text?: string;
    html?: string;
    attachments?: Attachment[];
  }) {
    try {
      if (!to?.length && !cc?.length && !bcc?.length) {
        throw new BadRequestException({
          message: this._i18n.t("email.errors.missingRecipient"),
        });
      }
      if (!text?.length && !html?.length && !attachments?.length) {
        throw new BadRequestException({
          message: this._i18n.t("email.errors.missingContent"),
        });
      }

      const info = await this._transporter.sendMail({
        from: `"${this._configService.get<string>("APPLICATION_NAME") as string}" <${this._APP_EMAIL}>`,
        to,
        cc,
        bcc,
        subject: this._i18n.t(this._subjectKey[subject]),
        text,
        html,
        attachments,
      });

      console.info("Message sent: %s", info.messageId);
      // Preview URL is only available when using an Ethereal test account
      console.info("Preview URL: %s", nodemailer.getTestMessageUrl(info));
    } catch (err) {
      console.error("Error while sending mail:", err);
    }
  }

  emailTemplate(input: EmailTemplateInput) {
    if (input.subject == EmailSubjectEnum.NEW_USER_REGISTERED) {
      return this.buildNewUserEmail(input.data);
    }
    return this.buildOtpEmail({ ...input.data, subject: input.subject });
  }

  // ------------------------------------------------ CHECK OTP --------------------------------------------------- //
  async checkOTP({
    email,
    otp,
    subject = EmailSubjectEnum.CONFIRM_EMAIL,
    maxAttempts = this._configService.get<number>("MAX_OTP_ATTEMPTS") as number,
  }: {
    email: string;
    otp: string;
    subject: EmailSubjectEnum;
    maxAttempts?: number;
  }) {
    const otpKey = this.userEmailKey({ email, subject });
    const attemptsKey = this._userOtpAttemptsKey({ email, subject });

    const hashOtp = await this._cacheService.get({ key: otpKey });

    if (!hashOtp) {
      throw new BadRequestException({
        message: this._i18n.t("auth.errors.invalidOtp"),
      });
    }

    const attempts = await this._cacheService.incrBy({ key: attemptsKey });

    if (attempts == 1) {
      const otpTTL = await this._cacheService.ttl({ key: otpKey });
      await this._cacheService.expire({
        key: attemptsKey,
        ttl: Math.max(otpTTL, 1),
      });
    }

    if (attempts > maxAttempts) {
      await this._cacheService.del({ key: [otpKey, attemptsKey] });
      throw new TooManyRequestsException(
        this._i18n.t("email.errors.otpAttemptsExceeded"),
      );
    }

    if (
      !(await this._securityService.compare({
        plainText: otp,
        cipherText: hashOtp,
      }))
    ) {
      throw new BadRequestException({
        message: this._i18n.t("auth.errors.invalidOtp"),
      });
    }

    await this._cacheService.del({ key: attemptsKey });
  }

  // ------------------------------------------------ SEND OTP --------------------------------------------------- //
  async sendEmailOtp({
    email,
    subject = EmailSubjectEnum.CONFIRM_EMAIL,
    maxTrials = this._configService.get<number>("MAX_OTP_TRIALS") as number,
    otpExpiresTime = this._configService.get<number>(
      "OTP_EXPIRES_TIME",
    ) as number,
    blockOtpTime = this._configService.get<number>("BLOCK_OTP_TIME") as number,
  }: {
    email: string;
    subject?: OtpEmailSubject;
    maxTrials?: number;
    otpExpiresTime?: number;
    blockOtpTime?: number;
  }) {
    const otpKey = this.userEmailKey({ email, subject });
    const trialsKey = this.userOtpTrialsKey({ email, subject });

    const existOtpTTL = await this._cacheService.ttl({ key: otpKey });

    if (existOtpTTL > 0) {
      throw new ConflictException({
        message: this._i18n.t("email.errors.otpStillValid"),
      });
    }

    const currentTrials =
      (await this._cacheService.get({ key: trialsKey })) ?? 0;

    if (currentTrials >= maxTrials) {
      throw new TooManyRequestsException(
        this._i18n.t("email.errors.otpLimitReached"),
      );
    }

    const otp = this._createOtp();

    await this._cacheService.set({
      key: otpKey,
      value: await this._securityService.hash({ plainText: otp }),
      ttl: otpExpiresTime,
    });

    const finalTrials = await this._cacheService.incrBy({ key: trialsKey });

    if (finalTrials == 1 || finalTrials == maxTrials) {
      await this._cacheService.expire({ key: trialsKey, ttl: blockOtpTime });
    }

    const template: EmailTemplateInput = {
      subject,
      data: {
        code: otp,
        expiresIn: Math.ceil(otpExpiresTime / 60),
      },
    };

    emailEvent.emit(EventsEnum.SEND_EMAIL, () => {
      this.sendEmail({
        to: email,
        subject,
        html: this.emailTemplate(template),
      });
    });
  }
}
