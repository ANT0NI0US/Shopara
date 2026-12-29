import { Types } from "mongoose";
import { DeleteStatusEnum } from "../enum/status.enum.js";
import { IBrand } from "./brand.interface.js";
import { ICategory } from "./category.interface.js";
import { IUser } from "./user.interface.js";

export interface IProduct {
  name: string;
  description: string;
  slug: string;

  image?: string;
  gallery?: string[];
  stock: number;
  rating?: number;

  originalPrice: number;
  salePrice: number;
  discountPercent?: number;
  finalPrice: number;

  categoryId: string | ICategory | Types.ObjectId;
  brandId: string | IBrand | Types.ObjectId;

  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;
  notifyUsers?: string[] | IUser[] | Types.ObjectId[]; // dh 34an lma ykon al product dh out of stoke byb2a fyh zorar kdh tdos 3lyh by2olk lma al stock yrg3 w yzyd hnbl8k 3la tol
  status: DeleteStatusEnum;
  createdAt?: Date;
  updatedAt?: Date;
}
