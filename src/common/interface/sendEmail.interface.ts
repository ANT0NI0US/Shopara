import { HUser } from "../../model/user.model.js";
import { EmailSubjectEnum } from "../enum/email.enum.js";

export interface IEmailLayout {
  content: string;
}

export interface IUserEmail {
  email: string;
  subject: EmailSubjectEnum;
}

export interface INewUserEmailData {
  user: HUser;
}

export type OtpEmailSubject = Exclude<
  EmailSubjectEnum,
  EmailSubjectEnum.NEW_USER_REGISTERED
>;

export interface IOtpEmailData {
  subject: OtpEmailSubject;
  code: string;
  expiresIn: number;
}

export type EmailTemplateInput =
  | {
      subject: EmailSubjectEnum.NEW_USER_REGISTERED;
      data: INewUserEmailData;
    }
  | {
      subject: OtpEmailSubject;
      data: Omit<IOtpEmailData, "subject">;
    };
