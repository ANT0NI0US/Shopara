import { Types } from "mongoose";
import { IBrand } from "./brand.interface.js";
import { ISoftDelete } from "./soft-delete.interface.js";
import { IUser } from "./user.interface.js";

export interface ICategory extends ISoftDelete {
  name: string;
  slug: string;
  image: string;
  brandsId: string[] | IBrand[] | Types.ObjectId[];
  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}
