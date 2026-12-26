import { i18nValidationMessage } from "@nestjs/i18n";
import { Type } from "class-transformer";
import { IsDate, IsIn, IsJWT, IsPhoneNumber, Matches } from "class-validator";
import { IsMatch } from "../../../common/decorator/match.decorator.js";
import { LogoutEnum } from "../../../common/enum/security.enum.js";
import { GenderEnum } from "../../../common/enum/user.enum.js";
import {
  IsDOBField,
  IsEmailField,
  IsFcmField,
  IsGenderField,
  IsOtpField,
  IsPasswordField,
  IsPhoneNumberField,
} from "../../../common/validation.js";

export class ConfirmTwoStepVerificationDto {
  @IsOtpField()
  otp: string;
}

export class LoginConfirmationDto extends ConfirmTwoStepVerificationDto {
  @IsEmailField()
  email: string;

  @IsFcmField()
  FCM?: string;
}

export class RequestForgetPasswordCodeDto {
  @IsEmailField()
  email: string;
}

export class LoginDto extends RequestForgetPasswordCodeDto {
  @IsPasswordField()
  password: string;

  @IsFcmField()
  FCM?: string;
}

export class VerifyForgotPasswordCodeDto extends RequestForgetPasswordCodeDto {
  @IsOtpField()
  otp: string;
}

export class ResetPasswordDto extends VerifyForgotPasswordCodeDto {
  @IsPasswordField()
  password: string;
}

export class LogoutDto {
  @IsFcmField()
  FCM?: string;

  @IsIn([LogoutEnum.DEVICE, LogoutEnum.ALL])
  action: LogoutEnum;
}

export class ReSendConfirmEmailDto {
  @IsEmailField()
  email: string;
}

export class ConfirmEmailDto extends ConfirmTwoStepVerificationDto {
  @IsEmailField()
  email: string;

  @IsFcmField()
  FCM?: string;
}

export class SignupDto extends LoginDto {
  @Matches(/^\s*\S{2,30}\s+\S(?:.{0,28}\S)\s*$/, {
    message: i18nValidationMessage("validation.fullName"),
  })
  username: string;

  @IsPhoneNumberField()
  phone: string;

  @IsMatch("password", {
    message: i18nValidationMessage("validation.passwordMismatch"),
  })
  confirmPassword: string;

  @IsDOBField()
  DOB: Date;

  @IsGenderField()
  gender: GenderEnum;
}

export class SignupLoginWithGmailDto {
  @IsJWT()
  idToken: string;
}
