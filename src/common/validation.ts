import { applyDecorators } from "@nestjs/common";
import { i18nValidationMessage } from "@nestjs/i18n";
import { Transform, Type } from "class-transformer";
import {
  IsArray,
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
  MinDate,
} from "class-validator";
import { PAGINATION } from "./constants/pagination.constants.js";
import { LanguageEnum } from "./enum/language.enum.js";
import { GenderEnum } from "./enum/user.enum.js";

export type IdEntity =
  "brand" | "category" | "user" | "product" | "cart" | "coupon";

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

export const IsFutureDate = () =>
  applyDecorators(
    Type(() => Date),
    IsDate(),
    MinDate(() => new Date(), {
      message: i18nValidationMessage("validation.futureDate"),
    }),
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

export const ToUniqueArray = () =>
  Transform(({ value }) =>
    value === undefined
      ? value
      : [...new Set(Array.isArray(value) ? value : [value])],
  );

export const IsIdArrayField = (entity: IdEntity) =>
  applyDecorators(
    ToUniqueArray(),
    IsIdField(entity, { each: true }),
    IsOptional(),
    IsArray(),
  );

export const ToBoolean = () =>
  Transform(({ value }) => {
    if (value == "true") return true;
    if (value == "false") return false;

    return value;
  });
