import { Types } from "mongoose";
import { DeleteStatusEnum } from "../enum/status.enum.js";
import { IUser } from "./user.interface.js";

export interface IBrand {
  name: string;
  slug: string;
  image: string;
  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;
  status: DeleteStatusEnum;
  createdAt?: Date;
  updatedAt?: Date;
}
