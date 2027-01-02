import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { PopulateOptions, QueryFilter } from "mongoose";
import { adminDeletedFilter, searchFilter } from "../../common/utils/query.js";
import { hasUpdateData } from "../../common/utils/update.js";
import { ICategory } from "../../common/interface/category.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { FileType } from "../../common/types/multer.types.js";
import { toObjectId } from "../../common/utils/objectId.js";
import { HCategory } from "../../model/category.model.js";
import { HUser } from "../../model/user.model.js";
import * as dto from "./category.dto.js";

const categoryPopulate: PopulateOptions[] = [
  { path: "brandsId", select: "name slug image" },
];

@Injectable()
export class CategoryService {
  constructor(
    private readonly _categoryRepository: CategoryRepository,
    private readonly _brandRepository: BrandRepository,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  private _CategoryFolderName: string = "Categories";

  private async _paginateCategories({
    filter,
    query,
  }: {
    filter: QueryFilter<ICategory>;
    query: dto.FindAllCategoryQueryDto;
  }): Promise<IPaginate<ICategory>> {
    const { page, limit, search } = query;

    Object.assign(filter, searchFilter(search, ["name", "slug"]));

    const data = await this._categoryRepository.paginate({
      filter,
      options: {
        sort: { createdAt: -1 },
        populate: categoryPopulate,
      },
      page,
      limit,
    });

    return {
      ...data,
      docs: (data.docs as HCategory[]).map((doc) => doc.toJSON()),
    };
  }

  private async _findCategoryById({
    categoryId,
    includeArchived = false,
  }: {
    categoryId: string;
    includeArchived?: boolean;
  }): Promise<ICategory> {
    const category = await this._categoryRepository.findOne({
      filter: {
        _id: categoryId,
        ...(includeArchived && { paranoid: false }),
      },
      options: { populate: categoryPopulate },
    });

    if (!category) {
      throw new NotFoundException(this._i18n.t("category.errors.notFound"));
    }

    return category.toJSON();
  }

  private async _ensureBrandsExist({
    brandsId,
  }: {
    brandsId: string[];
  }): Promise<void> {
    const count = await this._brandRepository.countDocuments({
      filter: { _id: { $in: brandsId } },
    });

    if (count !== brandsId.length) {
      throw new NotFoundException(
        this._i18n.t("category.errors.brandsNotFound"),
      );
    }
  }

  async create({
    body,
    user,
    file,
  }: {
    body: dto.CreateCategoryDto;
    user: HUser;
    file: FileType;
  }): Promise<ICategory> {
    const { name, brandsId = [] } = body;

    const duplicated = await this._categoryRepository.findOne({
      filter: { name, paranoid: false },
    });

    if (duplicated) {
      throw new ConflictException(this._i18n.t("category.errors.duplicated"));
    }

    if (brandsId.length) {
      await this._ensureBrandsExist({ brandsId });
    }

    const image = await this._cloudService.uploadAssetWithSize({
      path: this._CategoryFolderName,
      file,
    });

    let doc: HCategory;

    try {
      doc = await this._categoryRepository.createOne({
        data: {
          name,
          brandsId: brandsId.map((id) => toObjectId({ id })) ?? [],
          createdBy: user._id,
          image,
        },
      });
    } catch (error) {
      await this._cloudService.deleteAsset({ Key: image });
      throw error;
    }

    await doc.populate(categoryPopulate);

    return doc.toJSON();
  }

  async update({
    params,
    body,
    user,
    file,
  }: {
    params: dto.CategoryIdDto;
    body: dto.UpdateCategoryDto;
    user: HUser;
    file?: FileType;
  }) {
    const { categoryId } = params;
    const { name, brandsId = [], removeBrandsId = [] } = body;

    if (!hasUpdateData(body, !!file)) {
      throw new BadRequestException(this._i18n.t("validation.emptyUpdate"));
    }

    const existingCategory = await this._categoryRepository.findOne({
      filter: {
        _id: categoryId,
      },
    });

    if (!existingCategory) {
      throw new NotFoundException(this._i18n.t("category.errors.notFound"));
    }

    if (name) {
      const duplicated = await this._categoryRepository.findOne({
        filter: { name, paranoid: false, _id: { $ne: existingCategory._id } },
      });

      if (duplicated) {
        throw new ConflictException(this._i18n.t("category.errors.duplicated"));
      }
    }

    if (brandsId.length) {
      await this._ensureBrandsExist({ brandsId });
    }

    let oldImage: string | undefined;
    let image: string | undefined;

    if (file) {
      oldImage = existingCategory.image;

      image = await this._cloudService.uploadAssetWithSize({
        path: this._CategoryFolderName,
        file,
      });
    }

    const addedBrands = brandsId.map((id) => toObjectId({ id }));
    const removedBrands = removeBrandsId.map((id) => toObjectId({ id }));

    let doc: HCategory | undefined | null;

    try {
      doc = await this._categoryRepository.findOneAndUpdate({
        filter: { _id: existingCategory._id },
        update: [
          {
            $set: {
              updatedBy: user._id,
              ...(name && { name }),
              ...(image && { image }),
              brandsId: {
                $setUnion: [
                  {
                    $setDifference: [
                      { $ifNull: ["$brandsId", []] },
                      removedBrands,
                    ],
                  },
                  addedBrands,
                ],
              },
            },
          },
        ],
        options: { populate: categoryPopulate },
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
      throw new BadRequestException(
        this._i18n.t("category.errors.updateFailed"),
      );
    }

    if (oldImage) {
      await this._cloudService.deleteAsset({ Key: oldImage });
    }

    return doc.toJSON();
  }

  async findAll({
    query,
  }: {
    query: dto.FindAllCategoryQueryDto;
  }): Promise<IPaginate<ICategory>> {
    return this._paginateCategories({ filter: {}, query });
  }

  async findAllForAdmin({
    query,
  }: {
    query: dto.AdminFindAllCategoryQueryDto;
  }): Promise<IPaginate<ICategory>> {
    return this._paginateCategories({
      filter: adminDeletedFilter(query.deleted),
      query,
    });
  }

  async findOne({ params }: { params: dto.CategoryIdDto }): Promise<ICategory> {
    return this._findCategoryById({ categoryId: params.categoryId });
  }

  async findOneForAdmin({
    params,
  }: {
    params: dto.CategoryIdDto;
  }): Promise<ICategory> {
    return this._findCategoryById({
      categoryId: params.categoryId,
      includeArchived: true,
    });
  }

  async freeze({ params, user }: { params: dto.CategoryIdDto; user: HUser }) {
    const { categoryId } = params;

    const category = await this._categoryRepository.findOneAndUpdate({
      filter: { _id: categoryId },
      update: { deletedAt: new Date(), deletedBy: user._id },
    });

    if (!category) {
      throw new NotFoundException(this._i18n.t("category.errors.notFound"));
    }
  }

  async restore({
    params,
    user,
  }: {
    params: dto.CategoryIdDto;
    user: HUser;
  }): Promise<ICategory> {
    const { categoryId } = params;

    const category = await this._categoryRepository.findOneAndUpdate({
      filter: {
        _id: categoryId,
        paranoid: false,
      },
      update: {
        restoredAt: new Date(),
        restoredBy: user._id,
        $unset: { deletedAt: 1, deletedBy: 1 },
      },
      options: { populate: categoryPopulate },
    });

    if (!category) {
      throw new NotFoundException(this._i18n.t("category.errors.notFound"));
    }

    return category.toJSON();
  }

  async hardDelete({ params }: { params: dto.CategoryIdDto }) {
    const { categoryId } = params;

    const category = await this._categoryRepository.findOneAndDelete({
      filter: { _id: categoryId },
    });

    if (!category) {
      throw new NotFoundException(this._i18n.t("category.errors.notFound"));
    }

    await this._cloudService.deleteAsset({ Key: category.image });
  }
}
