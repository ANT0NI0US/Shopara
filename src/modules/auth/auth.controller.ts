import {
  Body,
  Controller,
  HttpCode,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import type { Request } from "express";
import { Token } from "../../common/decorator/tokeType.decorator.js";
import { Payload, User } from "../../common/decorator/user.decorator.js";
import { TokenTypeEnum } from "../../common/enum/security.enum.js";
import { AuthenticationGuard } from "../../common/guards/authentication/authentication.guard.js";
import { type IAuthRequest } from "../../common/interface/auth.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import { type TokenPayloadType } from "../../common/types/jwtPayload.types.js";
import { getIssuer } from "../../common/utils/issuer.js";
import { type HUser } from "../../model/user.model.js";
import { AuthService } from "./auth.service.js";
import * as dto from "./auth.dto.js";
import type * as entities from "./auth.entities.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly _authService: AuthService,
    private readonly _i18n: I18nService,
  ) {}

  @Post("signup-with-gmail")
  async signupLoginWithGmail(
    @Body() body: dto.SignupLoginWithGmailDto,
    @Req() req: Request,
  ): Promise<IResponse<entities.ITokensResponse>> {
    const { status, ...tokens } = await this._authService.signupLoginWithGmail({
      body,
      issuer: getIssuer(req),
    });

    return {
      status,
      message:
        status == 200
          ? this._i18n.t("auth.success.gmailLogin")
          : this._i18n.t("auth.success.gmailSignup"),
      data: tokens,
    };
  }

  @Post("signup")
  async signup(@Body() body: dto.SignupDto): Promise<IResponse> {
    const tokens = await this._authService.signup({
      body,
    });

    return {
      status: 201,
      message: this._i18n.t("auth.success.signup"),
    };
  }

  @Patch("confirm-email")
  async confirmEmail(
    @Body() body: dto.ConfirmEmailDto,
    @Req() req: Request,
  ): Promise<IResponse<entities.ITokensResponse>> {
    const tokens = await this._authService.confirmEmail({
      body,
      issuer: getIssuer(req),
    });

    return {
      message: this._i18n.t("auth.success.emailConfirmed"),
      data: tokens,
    };
  }

  @Patch("resend-confirm-email")
  async reSendConfirmEmail(
    @Body() body: dto.ReSendConfirmEmailDto,
  ): Promise<IResponse> {
    await this._authService.reSendConfirmEmail({
      body,
    });

    return {
      message: this._i18n.t("auth.success.otpSentIfRegistered"),
    };
  }

  @HttpCode(200)
  @Post("login")
  async login(
    @Body() body: dto.LoginDto,
    @Req() req: Request,
  ): Promise<IResponse<entities.ITokensResponse | void>> {
    const tokens = await this._authService.login({
      body,
      issuer: getIssuer(req),
    });

    return {
      message: tokens
        ? this._i18n.t("auth.success.login")
        : this._i18n.t("auth.success.otpSent"),
      data: tokens,
    };
  }

  @Patch("login-confirmation")
  async loginConfirmation(
    @Body() body: dto.LoginConfirmationDto,
    @Req() req: Request,
  ): Promise<IResponse<entities.ITokensResponse>> {
    const tokens = await this._authService.loginConfirmation({
      body,
      issuer: getIssuer(req),
    });

    return { message: this._i18n.t("auth.success.login"), data: tokens };
  }

  @UseGuards(AuthenticationGuard)
  @Post("enable-two-step-verification")
  async enableTwoStepVerification(@User() user: HUser): Promise<IResponse> {
    await this._authService.enableTwoStepVerification({
      user,
    });

    return { message: this._i18n.t("auth.success.otpSent") };
  }

  @UseGuards(AuthenticationGuard)
  @Patch("confirm-two-step-verification")
  async confirmTwoStepVerification(
    @Body() body: dto.ConfirmTwoStepVerificationDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this._authService.confirmTwoStepVerification({
      user,
      body,
    });

    return { message: this._i18n.t("auth.success.twoStepVerificationEnabled") };
  }

  @Post("request-forgot-password-code")
  async requestForgetPasswordCode(
    @Body() body: dto.RequestForgetPasswordCodeDto,
  ): Promise<IResponse> {
    await this._authService.requestForgetPasswordCode({
      body,
    });

    return {
      message: this._i18n.t("auth.success.otpSentIfRegistered"),
    };
  }

  @Post("verify-forgot-password-code")
  async verifyForgotPasswordCode(
    @Body() body: dto.VerifyForgotPasswordCodeDto,
  ): Promise<IResponse> {
    await this._authService.verifyForgotPasswordCode({
      body,
    });

    return { message: this._i18n.t("auth.success.otpVerified") };
  }

  @Patch("reset-password")
  async resetPassword(@Body() body: dto.ResetPasswordDto): Promise<IResponse> {
    const tokens = await this._authService.resetPassword({
      body,
    });

    return { message: this._i18n.t("auth.success.passwordReset") };
  }

  @Token(TokenTypeEnum.REFRESH)
  @UseGuards(AuthenticationGuard)
  @Post("rotate-token")
  async rotateToken(@Req() req: IAuthRequest): Promise<IResponse> {
    const tokens = await this._authService.rotateToken({
      payload: req.payload,
      user: req.user,
      issuer: getIssuer(req),
    });

    return {
      message: this._i18n.t("auth.success.tokensRotated"),
      data: tokens,
    };
  }

  @UseGuards(AuthenticationGuard)
  @Post("logout")
  async logout(
    @Body() body: dto.LogoutDto,
    @User() user: HUser,
    @Payload() payload: TokenPayloadType,
  ): Promise<IResponse> {
    await this._authService.logout({
      payload,
      user,
      body,
    });

    return { message: this._i18n.t("auth.success.logout") };
  }
}
