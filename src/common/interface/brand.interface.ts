import { Types } from "mongoose";
import { ISoftDelete } from "./soft-delete.interface.js";
import { IUser } from "./user.interface.js";

export interface IBrand extends ISoftDelete {
  name: string;
  slug: string;
  image: string;

  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}
