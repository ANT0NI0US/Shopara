import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { I18nContext, I18nService } from "@nestjs/i18n";
import { OAuth2Client, type TokenPayload } from "google-auth-library";
import { EmailSubjectEnum } from "../../common/enum/email.enum.js";
import { LogoutEnum } from "../../common/enum/security.enum.js";
import { DeleteStatusEnum } from "../../common/enum/status.enum.js";
import { ProviderEnum } from "../../common/enum/user.enum.js";
import { TooManyRequestsException } from "../../common/exceptions/domain.exception.js";
import { CacheService } from "../../common/module/cache/cache.service.js";
import { SecurityService } from "../../common/module/security/security.service.js";
import { UserRepository } from "../../common/repository/user.repository.js";
import { EmailService } from "../../common/module/email/email.service.js";
import { TokenService } from "../../common/module/token/token.service.js";
import { TokenPayloadType } from "../../common/types/jwtPayload.types.js";
import { languageByLocale } from "../../common/utils/language.js";
import type { Env } from "../../config/env.validation.js";
import { HUser } from "../../model/user.model.js";
import type * as dto from "./auth.dto.js";
import type * as entities from "./auth.entities.js";

@Injectable()
export class AuthService {
  private readonly _MAX_INCORRECT_PASSWORD_ATTEMPTS: number;
  private readonly _BLOCK_OTP_TIME: number;
  private readonly _ACCESS_TOKEN_EXPIRES_IN: number;
  private readonly _WEB_CLIENT_IDS: string | string[];

  constructor(
    private readonly _configService: ConfigService<Env, true>,
    private readonly _userRepository: UserRepository,
    private readonly _securityService: SecurityService,
    private readonly _cacheService: CacheService,
    private readonly _emailService: EmailService,
    private readonly _tokenService: TokenService,
    private readonly _client: OAuth2Client,
    private readonly _i18n: I18nService,
    private readonly _i18nContext: I18nContext,
  ) {
    this._MAX_INCORRECT_PASSWORD_ATTEMPTS = this._configService.get(
      "MAX_INCORRECT_PASSWORD_ATTEMPTS",
      { infer: true },
    );
    this._BLOCK_OTP_TIME = this._configService.get("BLOCK_OTP_TIME", {
      infer: true,
    });
    this._ACCESS_TOKEN_EXPIRES_IN = this._configService.get(
      "ACCESS_TOKEN_EXPIRES_IN",
      {
        infer: true,
      },
    );
    this._WEB_CLIENT_IDS = this._configService.get("WEB_CLIENT_IDS", {
      infer: true,
    });
  }

  // private async handleLoginFCM({
  //   account,
  //   FCM,
  // }: {
  //   account: models.HUser;
  //   FCM?: string | undefined;
  // }) {
  //   if (!FCM) return;

  //   const lang = account.preferredLanguage ?? enums.LanguageEnum.AR;

  //   const tokens = await this._notificationService.getFCMs({
  //     userId: account._id,
  //   });

  //   await this._notificationService.sendNotifications({
  //     tokens,
  //     title: translate(lang, "notification.newLogin.title"),
  //     body: translate(lang, "notification.newLogin.body"),
  //   });

  //   await this._notificationService.addFCM({
  //     userId: account._id,
  //     FCMToken: FCM,
  //   });
  // }

  private async verifyGoogleAccount(idToken: string): Promise<TokenPayload> {
    // google-auth-library throws a plain Error for a fake / expired / wrong-audience token
    const ticket = await this._client
      .verifyIdToken({
        idToken,
        audience: this._WEB_CLIENT_IDS,
      })
      .catch(() => {
        throw new UnauthorizedException(
          this._i18n.t("auth.errors.invalidGoogleToken"),
        );
      });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new BadRequestException(
        this._i18n.t("auth.errors.invalidGoogleToken"),
      );
    }
    return payload;
  }

  async signupLoginWithGmail({
    body,
    issuer,
  }: {
    body: dto.SignupLoginWithGmailDto;
    issuer: string;
  }): Promise<entities.ISignupWithGmailResponse> {
    const { email, picture, email_verified, given_name, family_name } =
      await this.verifyGoogleAccount(body.idToken);

    if (!email || !email_verified) {
      throw new BadRequestException(
        this._i18n.t("auth.errors.googleEmailNotVerified"),
      );
    }

    const existingEmail = await this._userRepository.findOne({
      filter: { email, paranoid: false },
    });
    if (existingEmail) {
      // if the email already exist with any provider not equal google
      if (existingEmail.provider != ProviderEnum.GOOGLE) {
        throw new ConflictException(
          this._i18n.t("auth.errors.invalidProvider"),
        );
      }

      if (existingEmail.status == DeleteStatusEnum.ARCHIVE) {
        throw new ForbiddenException(
          this._i18n.t("auth.errors.accountArchived"),
        );
      }
      // login with gmail
      const { access_token, refresh_token } =
        await this._tokenService.createLoginCredentials({
          user: existingEmail,
          options: { issuer },
        });

      return { status: 200, access_token, refresh_token };
    }
    // signup with gmail
    const account = await this._userRepository.create({
      data: {
        firstName: given_name ?? email.split("@")[0],
        lastName: family_name,
        email,
        confirmEmail: new Date(),
        image: picture,
        provider: ProviderEnum.GOOGLE,
      },
    });

    const { access_token, refresh_token } =
      await this._tokenService.createLoginCredentials({
        user: account,
        options: { issuer },
      });

    return { status: 201, access_token, refresh_token };
  }

  async signup({ body }: { body: dto.SignupDto }) {
    const { email } = body;

    const existingEmail = await this._userRepository.findOne({
      filter: { email, paranoid: false },
    });

    if (existingEmail?.status == DeleteStatusEnum.ARCHIVE) {
      throw new ForbiddenException(this._i18n.t("auth.errors.accountArchived"));
    }

    if (existingEmail) {
      throw new ConflictException(this._i18n.t("auth.errors.emailExists"));
    }

    await this._userRepository.create({
      data: {
        ...body,
        preferredLanguage: languageByLocale(this._i18nContext.locale),
      },
    });

    await this._emailService.sendEmailOtp({
      email,
    });

    return;
  }

  async confirmEmail({
    body,
    issuer,
  }: {
    body: dto.ConfirmEmailDto;
    issuer: string;
  }): Promise<entities.ITokensResponse> {
    const { email, otp, FCM } = body;
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: false },
      },
    });

    if (!account) {
      throw new BadRequestException(this._i18n.t("auth.errors.invalidOtp"));
    }

    await this._emailService.checkOTP({
      email,
      otp,
      subject: EmailSubjectEnum.CONFIRM_EMAIL,
    });

    await this._userRepository.findByIdAndUpdate({
      id: account._id,
      update: {
        confirmEmail: new Date(),
      },
    });

    await this._cacheService.del({
      key: await this._cacheService.keys({
        prefix: this._emailService.userEmailKey({
          email,
          subject: EmailSubjectEnum.CONFIRM_EMAIL,
        }),
      }),
    });

    // await this.handleLoginFCM({ account, FCM });

    const { access_token, refresh_token } =
      await this._tokenService.createLoginCredentials({
        user: account,
        options: { issuer },
      });

    return { access_token, refresh_token };
  }

  async reSendConfirmEmail({ body }: { body: dto.ReSendConfirmEmailDto }) {
    const { email } = body;
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: false },
      },
    });

    if (!account) {
      return;
    }

    await this._emailService.sendEmailOtp({
      email,
    });
  }

  async login({
    body,
    issuer,
  }: {
    body: dto.LoginDto;
    issuer: string;
  }): Promise<entities.ITokensResponse | void> {
    const { email, password, FCM } = body;

    const LoginTrialsKey = `User::${email}::Login_Trials`;

    // 1) check the block FIRST, before touching the password at all
    const currentTrials =
      (await this._cacheService.get({
        key: LoginTrialsKey,
      })) ?? 0;

    if (currentTrials >= this._MAX_INCORRECT_PASSWORD_ATTEMPTS) {
      throw new TooManyRequestsException(
        this._i18n.t("auth.errors.loginLimitReached"),
      );
    }

    // Get the account that has the same email and signup with system and the confirmationEmail is true.
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: true },
        paranoid: false,
      },
      projection: "+password",
    });

    // If there is no account invalid credentials.
    if (!account) {
      throw new ForbiddenException(
        this._i18n.t("auth.errors.invalidCredentials"),
      );
    }

    // 2) Compare between the password that user enter and the actual user password.
    const match = await this._securityService.compare({
      plainText: password,
      cipherText: account.password as string,
    });

    // 3) wrong password → increase the trials and block when reaching the limit
    if (!match) {
      const finalTrials = await this._cacheService.incrBy({
        key: LoginTrialsKey,
      });

      if (
        finalTrials == 1 ||
        finalTrials == this._MAX_INCORRECT_PASSWORD_ATTEMPTS
      ) {
        await this._cacheService.expire({
          key: LoginTrialsKey,
          ttl: this._BLOCK_OTP_TIME,
        });
      }
      throw new ForbiddenException(
        this._i18n.t("auth.errors.invalidCredentials"),
      );
    }

    // 4) correct password and not blocked → reset the trials
    await this._cacheService.del({
      key: LoginTrialsKey,
    });

    if (account.status == DeleteStatusEnum.ARCHIVE) {
      throw new ForbiddenException(this._i18n.t("auth.errors.accountArchived"));
    }

    if (account.twoStepVerification) {
      await this._emailService.sendEmailOtp({
        email,
        subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
      });

      return;
    }

    // await this.handleLoginFCM({ account, FCM });

    const { access_token, refresh_token } =
      await this._tokenService.createLoginCredentials({
        user: account,
        options: { issuer },
      });

    return { access_token, refresh_token };
  }

  async loginConfirmation({
    body,
    issuer,
  }: {
    body: dto.LoginConfirmationDto;
    issuer: string;
  }): Promise<entities.ITokensResponse> {
    const { email, otp, FCM } = body;
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
      },
    });

    if (!account) {
      throw new BadRequestException(this._i18n.t("auth.errors.invalidOtp"));
    }

    if (!account.twoStepVerification) {
      throw new BadRequestException(this._i18n.t("auth.errors.invalidOtp"));
    }

    await this._emailService.checkOTP({
      email,
      otp,
      subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
    });

    await this._cacheService.del({
      key: [
        this._emailService.userEmailKey({
          email,
          subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
        }),
        this._emailService.userOtpTrialsKey({
          email,
          subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
        }),
      ],
    });

    // await this.handleLoginFCM({ account, FCM });

    const { access_token, refresh_token } =
      await this._tokenService.createLoginCredentials({
        user: account,
        options: { issuer },
      });

    return { access_token, refresh_token };
  }

  async enableTwoStepVerification({ user }: { user: HUser }) {
    const { email, twoStepVerification } = user;

    if (twoStepVerification) {
      throw new ConflictException(
        this._i18n.t("auth.errors.twoStepVerificationAlreadyEnabled"),
      );
    }

    await this._emailService.sendEmailOtp({
      email,
      subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
    });
  }

  async confirmTwoStepVerification({
    user,
    body,
  }: {
    user: HUser;
    body: dto.ConfirmTwoStepVerificationDto;
  }) {
    const { otp } = body;
    const { twoStepVerification } = user;

    if (twoStepVerification) {
      throw new ConflictException(
        this._i18n.t("auth.errors.twoStepVerificationAlreadyEnabled"),
      );
    }

    await this._emailService.checkOTP({
      email: user.email,
      otp,
      subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
    });

    await this._userRepository.findByIdAndUpdate({
      id: user._id,
      update: {
        twoStepVerification: true,
      },
    });

    await this._cacheService.del({
      key: [
        this._emailService.userEmailKey({
          email: user.email,
          subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
        }),
        this._emailService.userOtpTrialsKey({
          email: user.email,
          subject: EmailSubjectEnum.TWO_STEP_VERIFICATION,
        }),
      ],
    });

    await this._cacheService.del({
      key: this._tokenService.userBaseProfile({ userId: user._id }),
    });
  }

  // START RESET PASSWORD
  async requestForgetPasswordCode({
    body,
  }: {
    body: dto.RequestForgetPasswordCodeDto;
  }) {
    const { email } = body;
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: true },
      },
    });

    if (!account) {
      return;
    }

    await this._emailService.sendEmailOtp({
      email,
      subject: EmailSubjectEnum.FORGOT_PASSWORD,
    });
  }

  async verifyForgotPasswordCode({
    body,
  }: {
    body: dto.VerifyForgotPasswordCodeDto;
  }): Promise<HUser> {
    const { email, otp } = body;
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: true },
      },
    });

    if (!account) {
      throw new BadRequestException(this._i18n.t("auth.errors.invalidOtp"));
    }

    await this._emailService.checkOTP({
      email,
      otp,
      subject: EmailSubjectEnum.FORGOT_PASSWORD,
    });

    return account;
  }

  async resetPassword({ body }: { body: dto.ResetPasswordDto }) {
    const { email, otp, password } = body;
    const account = await this.verifyForgotPasswordCode({
      body: { email, otp },
    });

    account.password = password;
    account.changeCredentialsTime = new Date();

    await account.save();

    const [userRevokeKeys, userEmailKeys] = await Promise.all([
      this._cacheService.keys({
        prefix: this._tokenService.userBaseRevokeToken({
          userId: account._id,
        }),
      }),
      this._cacheService.keys({
        prefix: this._emailService.userEmailKey({
          email,
          subject: EmailSubjectEnum.FORGOT_PASSWORD,
        }),
      }),
    ]);

    await this._cacheService.del({
      key: [
        ...userRevokeKeys,
        ...userEmailKeys,
        this._tokenService.userBaseProfile({ userId: account._id }),
      ],
    });

    return;
  }
  // END RESET PASSWORD

  async rotateToken({
    payload,
    user,
    issuer,
  }: {
    payload: TokenPayloadType;
    user: HUser;
    issuer: string;
  }): Promise<entities.ITokensResponse> {
    const accessExpiresIn =
      (payload.iat + this._ACCESS_TOKEN_EXPIRES_IN) * 1000;
    const currentTime = Date.now() + 5 * 60000;

    if (currentTime < accessExpiresIn) {
      throw new ConflictException(this._i18n.t("auth.errors.rotateTooEarly"));
    }

    // revoke the old access + refresh tokens (they share the same jti),
    // so the old refresh token can't be used again after this rotate.
    await this._tokenService.createRevokeToken({ payload });

    // expires in refresh token REFRESH_TOKEN_EXPIRES_IN - (Math.ceil(Date.now() / 1000)) - payload.iat depend on the requirements.
    const { access_token, refresh_token } =
      await this._tokenService.createLoginCredentials({
        user,
        options: { issuer },
      });

    return { access_token, refresh_token };
  }

  async logout({
    payload,
    user,
    body,
  }: {
    payload: TokenPayloadType;
    user: HUser;
    body: dto.LogoutDto;
  }) {
    const { action, FCM } = body;
    switch (action) {
      case LogoutEnum.ALL:
        // logged out from every device → no device should receive notifications
        // await this._notificationService.removeFCMUser({ userId: user._id });

        await this._userRepository.findByIdAndUpdate({
          id: user._id,
          update: {
            changeCredentialsTime: new Date(),
          },
        });

        const userRevokeKeys = await this._cacheService.keys({
          prefix: this._tokenService.userBaseRevokeToken({
            userId: payload.sub,
          }),
        });

        await this._cacheService.del({
          key: [
            ...userRevokeKeys,
            this._tokenService.userBaseProfile({ userId: payload.sub }),
          ],
        });

        break;

      default:
        await this._tokenService.createRevokeToken({ payload });
        // logged out from this device only → remove its FCM token
        // if (FCM) {
        //   await this._notificationService.removeFCM({
        //     userId: user._id,
        //     FCMToken: FCM,
        //   });
        // }
        break;
    }
    return;
  }
}
