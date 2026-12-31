import { Types } from "mongoose";
import { IProduct } from "./product.interface.js";
import { IUser } from "./user.interface.js";

export interface ICartProduct {
  productId: string | Types.ObjectId | IProduct;
  quantity: number;
}

export interface ICart {
  userId: IUser | Types.ObjectId;
  products: ICartProduct[];
  createdAt?: Date;
  updatedAt?: Date;
}
