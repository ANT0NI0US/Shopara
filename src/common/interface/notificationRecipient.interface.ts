import { IdType } from "../types/system.types.js";

export interface INotificationRecipient {
  notification: IdType;
  user: IdType;
  seenAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
