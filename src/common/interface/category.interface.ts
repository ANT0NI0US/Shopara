import { Types } from "mongoose";
import { DeleteStatusEnum } from "../enum/status.enum.js";
import { IBrand } from "./brand.interface.js";
import { IUser } from "./user.interface.js";

export interface ICategory {
  name: string;
  slug: string;
  image: string;
  brandsId: string[] | IBrand[] | Types.ObjectId[];
  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;
  status: DeleteStatusEnum;
  createdAt?: Date;
  updatedAt?: Date;
}
