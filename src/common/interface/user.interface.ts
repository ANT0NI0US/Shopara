import { Types } from "mongoose";
import { LanguageEnum } from "../enum/language.enum.js";
import { DeleteStatusEnum } from "../enum/status.enum.js";
import { GenderEnum, ProviderEnum, RoleEnum } from "../enum/user.enum.js";

export interface IUser {
  firstName: string;
  lastName: string;
  username?: string;
  email: string;
  password?: string;
  phone: string; // phone here is required e-commerce needs it
  DOB?: Date;
  confirmEmail?: Date;
  image?: string;
  gender: GenderEnum;
  role: RoleEnum;
  provider: ProviderEnum;
  changeCredentialsTime?: Date;
  twoStepVerification?: boolean;
  status: DeleteStatusEnum;
  changeStatusAt?: Date;
  preferredLanguage?: LanguageEnum;
  notifyUsers?: IUser[] | Types.ObjectId[];
  createdAt?: Date;
  updatedAt?: Date;
}
