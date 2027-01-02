import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { QueryFilter } from "mongoose";
import { adminDeletedFilter, searchFilter } from "../../common/utils/query.js";
import { hasUpdateData } from "../../common/utils/update.js";
import { IBrand } from "../../common/interface/brand.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { FileType } from "../../common/types/multer.types.js";
import { HBrand } from "../../model/brand.model.js";
import { HUser } from "../../model/user.model.js";
import * as dto from "./brand.dto.js";

@Injectable()
export class BrandService {
  constructor(
    private readonly _brandRepository: BrandRepository,
    private readonly _categoryRepository: CategoryRepository,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  private _BrandFolderName: string = "Brands";

  private async _paginateBrands({
    filter,
    query,
  }: {
    filter: QueryFilter<IBrand>;
    query: dto.FindAllBrandQueryDto;
  }): Promise<IPaginate<IBrand>> {
    const { page, limit, search } = query;

    Object.assign(filter, searchFilter(search, ["name", "slug"]));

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

    const image = await this._cloudService.uploadAssetWithSize({
      path: this._BrandFolderName,
      file,
    });

    let doc: HBrand | undefined | null;
    try {
      doc = await this._brandRepository.createOne({
        data: {
          name,
          createdBy: user._id,
          image,
        },
      });
    } catch (error) {
      await this._cloudService.deleteAsset({ Key: image });
      throw error;
    }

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

    if (!hasUpdateData(body, !!file)) {
      throw new BadRequestException(this._i18n.t("validation.emptyUpdate"));
    }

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
        path: this._BrandFolderName,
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
    return this._paginateBrands({
      filter: adminDeletedFilter(query.deleted),
      query,
    });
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
      update: { deletedAt: new Date(), deletedBy: user._id },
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
        paranoid: false,
      },
      update: {
        restoredAt: new Date(),
        restoredBy: user._id,
        $unset: { deletedAt: 1, deletedBy: 1 },
      },
    });

    if (!brand) {
      throw new NotFoundException(this._i18n.t("brand.errors.notFound"));
    }

    return brand.toJSON();
  }

  async hardDelete({ params }: { params: dto.BrandIdDto }) {
    const { brandId } = params;

    const brand = await this._brandRepository.findOneAndDelete({
      filter: { _id: brandId },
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
