import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { FileInterceptor } from "@nestjs/platform-express";
import { Auth } from "../../common/decorator/auth.decorator.js";
import { User } from "../../common/decorator/user.decorator.js";
import { RoleEnum } from "../../common/enum/user.enum.js";
import { MulterInterceptor } from "../../common/interceptors/multer.interceptor.js";
import { ICoupon } from "../../common/interface/coupon.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import type { FileType } from "../../common/types/multer.types.js";
import {
  createUploader,
  fileValidation,
} from "../../common/utils/multer/multer.js";
import type { HUser } from "../../model/user.model.js";
import * as dto from "./coupon.dto.js";
import { CouponService } from "./coupon.service.js";

@Controller("coupon")
export class CouponController {
  constructor(
    private readonly _couponService: CouponService,
    private readonly _i18n: I18nService,
  ) {}

  @UseInterceptors(
    FileInterceptor("attachment", createUploader()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Post()
  async create(
    @UploadedFile(ParseFilePipe) file: FileType,
    @User() user: HUser,
    @Body() body: dto.CreateCouponDto,
  ): Promise<IResponse<ICoupon>> {
    const coupon = await this._couponService.create({ body, user, file });

    return { message: this._i18n.t("coupon.success.created"), data: coupon };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin")
  async findAllForAdmin(
    @Query() query: dto.AdminFindAllCouponQueryDto,
  ): Promise<IResponse<IPaginate<ICoupon>>> {
    const coupons = await this._couponService.findAllForAdmin({ query });

    return { message: this._i18n.t("coupon.success.listed"), data: coupons };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin/:couponId")
  async findOneForAdmin(
    @Param() params: dto.CouponIdDto,
  ): Promise<IResponse<ICoupon>> {
    const coupon = await this._couponService.findOneForAdmin({ params });

    return { message: this._i18n.t("coupon.success.retrieved"), data: coupon };
  }

  @UseInterceptors(
    FileInterceptor("attachment", createUploader()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Patch(":couponId")
  async update(
    @Param() params: dto.CouponIdDto,
    @Body() body: dto.UpdateCouponDto,
    @UploadedFile(new ParseFilePipe({ fileIsRequired: false })) file: FileType,
    @User() user: HUser,
  ): Promise<IResponse<ICoupon>> {
    const coupon = await this._couponService.update({
      params,
      body,
      user,
      file,
    });

    return { message: this._i18n.t("coupon.success.updated"), data: coupon };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":couponId/freeze")
  async freeze(
    @Param() params: dto.CouponIdDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this._couponService.freeze({ params, user });

    return { message: this._i18n.t("coupon.success.archived") };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":couponId/restore")
  async restore(
    @Param() params: dto.CouponIdDto,
    @User() user: HUser,
  ): Promise<IResponse<ICoupon>> {
    const coupon = await this._couponService.restore({ params, user });

    return { message: this._i18n.t("coupon.success.restored"), data: coupon };
  }

  @Auth(RoleEnum.ADMIN)
  @Delete(":couponId/hard-delete")
  async hardDelete(@Param() params: dto.CouponIdDto): Promise<IResponse> {
    await this._couponService.hardDelete({ params });

    return { message: this._i18n.t("coupon.success.deleted") };
  }
}
