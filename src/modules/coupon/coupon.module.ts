import { Module } from "@nestjs/common";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { CouponRepository } from "../../common/repository/coupon.repository.js";
import { CouponModel } from "../../model/coupon.model.js";
import { CouponController } from "./coupon.controller.js";
import { CouponService } from "./coupon.service.js";

@Module({
  imports: [CouponModel, CloudModule],
  controllers: [CouponController],
  providers: [CouponService, CouponRepository],
})
export class CouponModule {}
