import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Coupon } from "../../model/coupon.model.js";
import { ICoupon } from "../interface/coupon.interface.js";
import { DatabaseRepository } from "./base.repository.js";

@Injectable()
export class CouponRepository extends DatabaseRepository<ICoupon> {
  constructor(
    @InjectModel(Coupon.name) protected override readonly model: Model<ICoupon>,
  ) {
    super(model);
  }
}
