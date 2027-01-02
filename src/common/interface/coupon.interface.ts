import { Types } from "mongoose";
import { CouponTypeEnum } from "../enum/coupon.enum.js";
import { ISoftDelete } from "./soft-delete.interface.js";
import { IUser } from "./user.interface.js";

export interface ICouponUsage {
  userId: IUser | Types.ObjectId;
  orderId: Types.ObjectId;
  time: Date;
}

export interface ICoupon extends ISoftDelete {
  name: string;
  slug: string;
  image: string;

  type: CouponTypeEnum;
  discount: number;
  startDate: Date;
  endDate: Date;
  maxGlobalUses: number;
  maxUsesPerUser: number;
  usedBy: ICouponUsage[];

  createdBy: IUser | Types.ObjectId;
  updatedBy?: IUser | Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}
