import { IsOptional, Length } from "class-validator";
import { LanguageEnum } from "../../../common/enum/language.enum.js";
import { GenderEnum } from "../../../common/enum/user.enum.js";
import {
  IsDOBField,
  IsGenderField,
  IsPhoneNumberField,
  IsPreferredLanguageField,
} from "../../../common/validation.js";

export class UpdateDto {
  @IsOptional()
  @Length(2, 30)
  firstName: string;

  @IsOptional()
  @Length(2, 30)
  lastName: string;

  @IsOptional()
  @IsPhoneNumberField()
  phone: string;

  @IsOptional()
  @IsDOBField()
  DOB: Date;

  @IsOptional()
  @IsGenderField()
  gender: GenderEnum;

  @IsOptional()
  @IsPreferredLanguageField()
  preferredLanguage: LanguageEnum;
}

export class UpdatePreferredLanguageDto {
  @IsPreferredLanguageField()
  preferredLanguage: LanguageEnum;
}
