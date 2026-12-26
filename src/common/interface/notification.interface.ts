// import { LanguageEnum } from "../enum/language.enum.js";
import { NotificationTypeEnum } from "../enum/notification.enum.js";
import { IdType } from "../types/system.types.js";

export interface INotification {
  // title: { ar: string; en: string };
  title: string;
  // body: { ar: string; en: string };
  body: string;
  createdBy: IdType;
  type?: NotificationTypeEnum;
  post?: IdType;
  comment?: IdType;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface INotificationEventPayload {
  // recipients: { _id: IdType; preferredLanguage?: LanguageEnum }[];
  recipients: { _id: IdType }[];
  notificationData: Pick<INotification, "title" | "body">;
}
