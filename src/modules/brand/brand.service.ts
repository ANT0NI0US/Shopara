import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { QueryFilter } from "mongoose";
import { DeleteStatusEnum } from "../../common/enum/status.enum.js";
import { IBrand } from "../../common/interface/brand.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { FileType } from "../../common/types/multer.types.js";
import { HBrand } from "../../model/brand.model.js";
import { HUser } from "../../model/user.model.js";
import * as dto from "./brand.dto.js";

const BrandFolderName = "Brands";

@Injectable()
export class BrandService {
  constructor(
    private readonly _brandRepository: BrandRepository,
    private readonly _categoryRepository: CategoryRepository,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  private async _paginateBrands({
    filter,
    query,
  }: {
    filter: QueryFilter<IBrand>;
    query: dto.FindAllBrandQueryDto;
  }): Promise<IPaginate<IBrand>> {
    const { page, limit, search } = query;

    if (search?.trim()) {
      const searchRegex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );
      filter.$or = [{ name: searchRegex }, { slug: searchRegex }];
    }

    const data = await this._brandRepository.paginate({
      filter,
      options: { sort: { createdAt: -1 } },
      page,
      limit,
    });

    return {
      ...data,
      docs: (data.docs as HBrand[]).map((doc) => doc.toJSON()),
    };
  }

  private async _findBrandById({
    brandId,
    includeArchived = false,
  }: {
    brandId: string;
    includeArchived?: boolean;
  }): Promise<IBrand> {
    const brand = await this._brandRepository.findOne({
      filter: {
        _id: brandId,
        ...(includeArchived && { paranoid: false }),
      },
    });

    if (!brand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }

    return brand.toJSON();
  }

  async create({
    body,
    user,
    file,
  }: {
    body: dto.CreateBrandDto;
    user: HUser;
    file: FileType;
  }): Promise<IBrand> {
    const { name } = body;

    const duplicated = await this._brandRepository.findOne({
      filter: { name, paranoid: false },
    });

    if (duplicated) {
      throw new ConflictException(this._i18n.t("brand.errors.duplicated"));
    }

    const doc = await this._brandRepository.createOne({
      data: {
        name,
        createdBy: user._id,
        image: await this._cloudService.uploadAssetWithSize({
          path: BrandFolderName,
          file,
        }),
      },
    });

    return doc.toJSON();
  }

  async update({
    params,
    body,
    user,
    file,
  }: {
    params: dto.BrandIdDto;
    body: dto.UpdateBrandDto;
    user: HUser;
    file?: FileType;
  }) {
    const { brandId } = params;
    const { name } = body;

    const existingBrand = await this._brandRepository.findOne({
      filter: {
        _id: brandId,
      },
    });

    if (!existingBrand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }

    if (name) {
      const duplicated = await this._brandRepository.findOne({
        filter: { name, paranoid: false, _id: { $ne: existingBrand._id } },
      });

      if (duplicated) {
        throw new ConflictException(this._i18n.t("brand.errors.duplicated"));
      }
    }

    let oldImage: string | undefined;
    let image: string | undefined;

    if (file) {
      oldImage = existingBrand.image;

      image = await this._cloudService.uploadAssetWithSize({
        path: BrandFolderName,
        file,
      });
    }

    const updatedData: Partial<IBrand> = {
      updatedBy: user._id,
    };

    if (name) {
      updatedData.name = name;
    }

    if (image) {
      updatedData.image = image;
    }

    const doc = await this._brandRepository.findByIdAndUpdate({
      id: existingBrand._id,
      update: updatedData,
    });

    if (!doc) {
      throw new BadRequestException(this._i18n.t("brand.errors.updateFailed"));
    }

    if (oldImage) {
      await this._cloudService.deleteAsset({ Key: oldImage });
    }

    return doc.toJSON();
  }

  async findAll({
    query,
  }: {
    query: dto.FindAllBrandQueryDto;
  }): Promise<IPaginate<IBrand>> {
    return this._paginateBrands({ filter: {}, query });
  }

  async findAllForAdmin({
    query,
  }: {
    query: dto.AdminFindAllBrandQueryDto;
  }): Promise<IPaginate<IBrand>> {
    const { status } = query;

    let filter: QueryFilter<IBrand>;
    switch (status) {
      case DeleteStatusEnum.ARCHIVE:
        filter = { paranoid: false, status: DeleteStatusEnum.ARCHIVE };
        break;

      case DeleteStatusEnum.ACTIVE:
        filter = { status: DeleteStatusEnum.ACTIVE };
        break;

      default:
        filter = { paranoid: false };
        break;
    }

    return this._paginateBrands({ filter, query });
  }

  async findOne({ params }: { params: dto.BrandIdDto }): Promise<IBrand> {
    return this._findBrandById({ brandId: params.brandId });
  }

  async findOneForAdmin({
    params,
  }: {
    params: dto.BrandIdDto;
  }): Promise<IBrand> {
    return this._findBrandById({
      brandId: params.brandId,
      includeArchived: true,
    });
  }

  async freeze({ params, user }: { params: dto.BrandIdDto; user: HUser }) {
    const { brandId } = params;

    const brand = await this._brandRepository.findOneAndUpdate({
      filter: { _id: brandId },
      update: { status: DeleteStatusEnum.ARCHIVE, updatedBy: user._id },
    });

    if (!brand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }
  }

  async restore({
    params,
    user,
  }: {
    params: dto.BrandIdDto;
    user: HUser;
  }): Promise<IBrand> {
    const { brandId } = params;

    const brand = await this._brandRepository.findOneAndUpdate({
      filter: {
        _id: brandId,
        status: DeleteStatusEnum.ARCHIVE,
        paranoid: false,
      },
      update: { status: DeleteStatusEnum.ACTIVE, updatedBy: user._id },
    });

    if (!brand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }

    return brand.toJSON();
  }

  async hardDelete({ params }: { params: dto.BrandIdDto }) {
    const { brandId } = params;

    const brand = await this._brandRepository.findOneAndDelete({
      filter: { _id: brandId, status: DeleteStatusEnum.ARCHIVE },
    });

    if (!brand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }

    await this._categoryRepository.updateMany({
      filter: { brandsId: brand._id, paranoid: false },
      update: { $pull: { brandsId: brand._id } },
    });

    await this._cloudService.deleteAsset({ Key: brand.image });
  }
}
