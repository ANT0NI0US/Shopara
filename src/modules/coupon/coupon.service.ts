import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { I18nService } from "@nestjs/i18n";
import { QueryFilter } from "mongoose";
import { CouponTypeEnum } from "../../common/enum/coupon.enum.js";
import { ICoupon } from "../../common/interface/coupon.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { CouponRepository } from "../../common/repository/coupon.repository.js";
import { FileType } from "../../common/types/multer.types.js";
import { adminDeletedFilter, searchFilter } from "../../common/utils/query.js";
import { hasUpdateData } from "../../common/utils/update.js";
import { Env } from "../../config/env.validation.js";
import { HCoupon } from "../../model/coupon.model.js";
import { HUser } from "../../model/user.model.js";
import * as dto from "./coupon.dto.js";

@Injectable()
export class CouponService {
  private readonly _MAX_PERCENT_DISCOUNT!: number;
  constructor(
    private readonly _couponRepository: CouponRepository,
    private readonly _cloudService: CloudService,
    private readonly _configService: ConfigService<Env, true>,
    private readonly _i18n: I18nService,
  ) {
    this._MAX_PERCENT_DISCOUNT = this._configService.get(
      "MAX_PERCENT_DISCOUNT",
      {
        infer: true,
      },
    );
  }

  private _CouponFolderName: string = "Coupons";

  private async _paginateCoupons({
    filter,
    query,
  }: {
    filter: QueryFilter<ICoupon>;
    query: dto.AdminFindAllCouponQueryDto;
  }): Promise<IPaginate<ICoupon>> {
    const { page, limit, search } = query;

    Object.assign(filter, searchFilter(search, ["name", "slug"]));

    const data = await this._couponRepository.paginate({
      filter,
      options: { sort: { createdAt: -1 } },
      page,
      limit,
    });

    return {
      ...data,
      docs: (data.docs as HCoupon[]).map((doc) => doc.toJSON()),
    };
  }

  private async _findCouponById({
    couponId,
  }: {
    couponId: string;
  }): Promise<ICoupon> {
    const coupon = await this._couponRepository.findOne({
      filter: { _id: couponId, paranoid: false },
    });

    if (!coupon) {
      throw new NotFoundException(this._i18n.t("coupon.errors.notFound"));
    }

    return coupon.toJSON();
  }

  private _checkDiscount({
    type,
    discount,
  }: {
    type: CouponTypeEnum;
    discount: number;
  }) {
    if (
      type == CouponTypeEnum.PERCENT &&
      discount > this._MAX_PERCENT_DISCOUNT
    ) {
      throw new BadRequestException(
        this._i18n.t("coupon.errors.percentMax", {
          args: { max: this._MAX_PERCENT_DISCOUNT },
        }),
      );
    }
  }

  private async _checkDuplicatedName({
    name,
    excludeId,
  }: {
    name: string;
    excludeId?: HCoupon["_id"];
  }) {
    const duplicated = await this._couponRepository.findOne({
      filter: {
        name,
        paranoid: false,
        ...(excludeId && { _id: { $ne: excludeId } }),
      },
    });

    if (duplicated) {
      throw new ConflictException(this._i18n.t("coupon.errors.duplicated"));
    }
  }

  async create({
    body,
    user,
    file,
  }: {
    body: dto.CreateCouponDto;
    user: HUser;
    file: FileType;
  }): Promise<ICoupon> {
    const {
      name,
      type,
      discount,
      startDate,
      endDate,
      maxGlobalUses,
      maxUsesPerUser,
    } = body;

    this._checkDiscount({ type, discount });

    await this._checkDuplicatedName({ name });

    const image = await this._cloudService.uploadAssetWithSize({
      path: this._CouponFolderName,
      file,
    });

    try {
      const doc = await this._couponRepository.createOne({
        data: {
          name,
          type,
          discount,
          startDate,
          endDate,
          maxGlobalUses,
          ...(maxUsesPerUser !== undefined && { maxUsesPerUser }),
          image,
          createdBy: user._id,
        },
      });

      return doc.toJSON();
    } catch (error) {
      await this._cloudService.deleteAsset({ Key: image });

      throw error;
    }
  }

  async update({
    params,
    body,
    user,
    file,
  }: {
    params: dto.CouponIdDto;
    body: dto.UpdateCouponDto;
    user: HUser;
    file?: FileType;
  }): Promise<ICoupon> {
    const { couponId } = params;
    const {
      name,
      type,
      discount,
      startDate,
      endDate,
      maxGlobalUses,
      maxUsesPerUser,
    } = body;

    if (!hasUpdateData(body, !!file)) {
      throw new BadRequestException(this._i18n.t("validation.emptyUpdate"));
    }

    const existingCoupon = await this._couponRepository.findOne({
      filter: { _id: couponId },
    });

    if (!existingCoupon) {
      throw new NotFoundException(this._i18n.t("coupon.errors.notFound"));
    }

    this._checkDiscount({
      type: type ?? existingCoupon.type,
      discount: discount ?? existingCoupon.discount,
    });

    if (startDate || endDate) {
      const finalStartDate = startDate ?? existingCoupon.startDate;
      const finalEndDate = endDate ?? existingCoupon.endDate;

      if (
        new Date(finalEndDate).getTime() <= new Date(finalStartDate).getTime()
      ) {
        throw new BadRequestException(
          this._i18n.t("coupon.errors.invalidDates"),
        );
      }
    }

    const finalMaxGlobalUses = maxGlobalUses ?? existingCoupon.maxGlobalUses;
    const finalMaxUsesPerUser = maxUsesPerUser ?? existingCoupon.maxUsesPerUser;

    if (finalMaxUsesPerUser > finalMaxGlobalUses) {
      throw new BadRequestException(
        this._i18n.t("coupon.errors.perUserExceedsGlobal"),
      );
    }

    if (finalMaxGlobalUses < existingCoupon.usedBy.length) {
      throw new BadRequestException(
        this._i18n.t("coupon.errors.globalBelowUsed", {
          args: { used: existingCoupon.usedBy.length },
        }),
      );
    }

    if (name) {
      await this._checkDuplicatedName({ name, excludeId: existingCoupon._id });
    }

    let oldImage: string | undefined;
    let image: string | undefined;

    if (file) {
      oldImage = existingCoupon.image;

      image = await this._cloudService.uploadAssetWithSize({
        path: this._CouponFolderName,
        file,
      });
    }

    const updatedData: Partial<ICoupon> = {
      updatedBy: user._id,
      ...(name && { name }),
      ...(type !== undefined && { type }),
      ...(discount !== undefined && { discount }),
      ...(startDate && { startDate }),
      ...(endDate && { endDate }),
      ...(maxGlobalUses !== undefined && { maxGlobalUses }),
      ...(maxUsesPerUser !== undefined && { maxUsesPerUser }),
      ...(image && { image }),
    };

    let doc: HCoupon | null | undefined;

    try {
      doc = await this._couponRepository.findByIdAndUpdate({
        id: existingCoupon._id,
        update: updatedData,
      });
    } catch (error) {
      if (image) {
        await this._cloudService.deleteAsset({ Key: image });
      }

      throw error;
    }

    if (!doc) {
      if (image) {
        await this._cloudService.deleteAsset({ Key: image });
      }

      throw new BadRequestException(this._i18n.t("coupon.errors.updateFailed"));
    }

    if (oldImage) {
      await this._cloudService.deleteAsset({ Key: oldImage });
    }

    return doc.toJSON();
  }

  async findAllForAdmin({
    query,
  }: {
    query: dto.AdminFindAllCouponQueryDto;
  }): Promise<IPaginate<ICoupon>> {
    return this._paginateCoupons({
      filter: adminDeletedFilter(query.deleted),
      query,
    });
  }

  async findOneForAdmin({
    params,
  }: {
    params: dto.CouponIdDto;
  }): Promise<ICoupon> {
    return this._findCouponById({ couponId: params.couponId });
  }

  async freeze({ params, user }: { params: dto.CouponIdDto; user: HUser }) {
    const coupon = await this._couponRepository.findOneAndUpdate({
      filter: { _id: params.couponId },
      update: { deletedAt: new Date(), deletedBy: user._id },
    });

    if (!coupon) {
      throw new NotFoundException(this._i18n.t("coupon.errors.notFound"));
    }
  }

  async restore({
    params,
    user,
  }: {
    params: dto.CouponIdDto;
    user: HUser;
  }): Promise<ICoupon> {
    const coupon = await this._couponRepository.findOneAndUpdate({
      filter: {
        _id: params.couponId,
        paranoid: false,
      },
      update: {
        restoredAt: new Date(),
        restoredBy: user._id,
        $unset: { deletedAt: 1, deletedBy: 1 },
      },
    });

    if (!coupon) {
      throw new NotFoundException(this._i18n.t("coupon.errors.notFound"));
    }

    return coupon.toJSON();
  }

  async hardDelete({ params }: { params: dto.CouponIdDto }) {
    const coupon = await this._couponRepository.findOneAndDelete({
      filter: { _id: params.couponId },
    });

    if (!coupon) {
      throw new NotFoundException(this._i18n.t("coupon.errors.notFound"));
    }

    await this._cloudService.deleteAsset({ Key: coupon.image });
  }
}
