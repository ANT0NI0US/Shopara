import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import {
  IsDate,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from "class-validator";
import { IsAfter } from "../../common/decorator/after.decorator.js";
import { IsGTE } from "../../common/decorator/gte.decorator.js";
import { AdminPaginationQueryDto } from "../../common/dto/pagination.dto.js";
import { CouponTypeEnum } from "../../common/enum/coupon.enum.js";
import { ICoupon } from "../../common/interface/coupon.interface.js";
import { IsFutureDate, IsIdField } from "../../common/validation.js";

export class CouponIdDto {
  @IsIdField("coupon")
  couponId: string;
}

export class CreateCouponDto implements Partial<ICoupon> {
  @Length(2, 50)
  @IsString()
  name: string;

  @IsIn([CouponTypeEnum.PERCENT, CouponTypeEnum.FIXED])
  @Type(() => Number)
  type: CouponTypeEnum;

  @Min(1)
  @IsNumber()
  @Type(() => Number)
  discount: number;

  @IsFutureDate()
  startDate: Date;

  @IsAfter("startDate")
  @IsDate()
  @Type(() => Date)
  endDate: Date;

  @IsGTE("maxUsesPerUser")
  @Min(1)
  @IsInt()
  @Type(() => Number)
  maxGlobalUses: number;

  @Min(1)
  @IsInt()
  @Type(() => Number)
  @IsOptional()
  maxUsesPerUser?: number;
}

export class UpdateCouponDto extends PartialType(CreateCouponDto, {
  skipNullProperties: false,
}) {}

export class AdminFindAllCouponQueryDto extends AdminPaginationQueryDto {}
