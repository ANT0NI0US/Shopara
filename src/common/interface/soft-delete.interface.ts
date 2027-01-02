import { Types } from "mongoose";
import { IUser } from "./user.interface.js";

export interface ISoftDelete {
  deletedAt?: Date;
  deletedBy?: Types.ObjectId | IUser;
  restoredAt?: Date;
  restoredBy?: Types.ObjectId | IUser;
}
