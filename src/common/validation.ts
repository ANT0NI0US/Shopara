import { applyDecorators } from "@nestjs/common";
import { i18nValidationMessage } from "@nestjs/i18n";
import { Type } from "class-transformer";
import {
  IsDate,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsStrongPassword,
  Matches,
  Max,
  Min,
} from "class-validator";
import { LanguageEnum } from "./enum/language.enum.js";
import { GenderEnum } from "./enum/user.enum.js";
import { PAGINATION } from "./constants/pagination.constants.js";

export type IdEntity = "brand";

export const IsEmailField = () =>
  applyDecorators(
    IsEmail({}, { message: i18nValidationMessage("validation.email") }),
  );

export const IsPasswordField = () =>
  applyDecorators(
    IsStrongPassword(
      { minLength: 8 },
      {
        message: i18nValidationMessage("validation.weakPassword"),
      },
    ),
  );

export const IsOtpField = () =>
  applyDecorators(
    Matches(/^\d{6}$/, {
      message: i18nValidationMessage("validation.otp"),
    }),
  );

export const IsFcmField = () => applyDecorators(IsOptional(), IsString());

export const IsGenderField = () =>
  applyDecorators(IsIn([GenderEnum.MALE, GenderEnum.FEMALE]));

export const IsDOBField = () =>
  applyDecorators(
    Type(() => Date),
    IsDate(),
  );

export const IsPhoneNumberField = () => applyDecorators(IsPhoneNumber());

export const IsPreferredLanguageField = () =>
  applyDecorators(IsIn([LanguageEnum.AR, LanguageEnum.EN]));

export const IsIdField = (entity: IdEntity, { each = false } = {}) =>
  applyDecorators(
    IsMongoId({
      each,
      message: i18nValidationMessage(`validation.invalidId.${entity}`),
    }),
  );

export const IsPage = () =>
  applyDecorators(
    Type(() => Number),
    IsInt(),
    IsOptional(),
    Min(PAGINATION.PAGE_MIN),
  );

export const IsLimit = () =>
  applyDecorators(
    Type(() => Number),
    IsInt(),
    IsOptional(),
    Min(PAGINATION.LIMIT_MIN),
    Max(PAGINATION.LIMIT_MAX),
  );
