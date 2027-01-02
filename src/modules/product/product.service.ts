import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { PopulateOptions, QueryFilter, Types } from "mongoose";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { IProduct } from "../../common/interface/product.interface.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { ProductRepository } from "../../common/repository/product.repository.js";
import { UserRepository } from "../../common/repository/user.repository.js";
import { FileType } from "../../common/types/multer.types.js";
import { toObjectId } from "../../common/utils/objectId.js";
import { adminDeletedFilter, searchFilter } from "../../common/utils/query.js";
import { hasUpdateData } from "../../common/utils/update.js";
import { HProduct } from "../../model/product.model.js";
import { HUser } from "../../model/user.model.js";
import {
  AdminFindAllProductQueryDto,
  CreateProductDto,
  FindAllProductQueryDto,
  ProductIdDto,
  UpdateProductDto,
} from "./product.dto.js";
import { Env } from "../../config/env.validation.js";
import { ConfigService } from "@nestjs/config";

const productPopulate: PopulateOptions[] = [
  { path: "brandId", select: "name slug image" },
  { path: "categoryId", select: "name slug image" },
  { path: "notifyUsers", select: "firstName lastName email phone" },
];

const productPublicPopulate: PopulateOptions[] = [
  { path: "brandId", select: "name slug image" },
  { path: "categoryId", select: "name slug image" },
];

@Injectable()
export class ProductService {
  private readonly _MAX_PRODUCT_GALLERY_IMAGES!: number;

  constructor(
    private readonly _categoryRepository: CategoryRepository,
    private readonly _productRepository: ProductRepository,
    private readonly _userRepository: UserRepository,
    private readonly _cloudService: CloudService,
    private readonly _configService: ConfigService<Env, true>,
    private readonly _i18n: I18nService,
  ) {
    this._MAX_PRODUCT_GALLERY_IMAGES = this._configService.get(
      "MAX_PRODUCT_GALLERY_IMAGES",
      {
        infer: true,
      },
    );
  }

  private _ProductFolderName: string = "Products";

  private async _paginateProducts({
    filter,
    query,
    isAdmin = false,
  }: {
    filter: QueryFilter<IProduct>;
    query: FindAllProductQueryDto;
    isAdmin?: boolean;
  }): Promise<IPaginate<IProduct>> {
    const { page, limit, search } = query;

    Object.assign(filter, searchFilter(search, ["name", "slug"]));

    const data = await this._productRepository.paginate({
      filter,
      ...(!isAdmin && { projection: { notifyUsers: 0 } }),
      options: {
        sort: { createdAt: -1 },
        populate: isAdmin ? productPopulate : productPublicPopulate,
      },
      page,
      limit,
    });

    return {
      ...data,
      docs: (data.docs as HProduct[]).map((doc) => doc.toJSON()),
    };
  }

  private async _findProductById({
    productId,
    isAdmin = false,
  }: {
    productId: string;
    isAdmin?: boolean;
  }): Promise<IProduct> {
    const product = await this._productRepository.findOne({
      filter: {
        _id: productId,
        ...(isAdmin && { paranoid: false }),
      },
      ...(!isAdmin && { projection: { notifyUsers: 0 } }),
      options: {
        populate: isAdmin ? productPopulate : productPublicPopulate,
      },
    });

    if (!product) {
      throw new NotFoundException(this._i18n.t("product.errors.notFound"));
    }

    return product.toJSON();
  }

  private _calcPrice({
    salePrice,
    discountPercent,
  }: {
    salePrice: number;
    discountPercent: number;
  }): number {
    const value = Number(
      (salePrice - (discountPercent / 100) * salePrice).toFixed(2),
    );

    return value > 0 ? value : 1;
  }

  private async _removeAttachments({
    image,
    gallery = [],
  }: {
    image: string | undefined;
    gallery: string[] | undefined;
  }) {
    const keysToDelete = image ? [...gallery, image] : gallery;

    if (keysToDelete.length) {
      await this._cloudService.deleteAssets({ Keys: keysToDelete });
    }
  }

  async create({
    body,
    user,
    files,
  }: {
    body: CreateProductDto;
    user: HUser;
    files: {
      attachment?: FileType[];
      gallery?: FileType[];
    };
  }): Promise<IProduct> {
    const {
      categoryId,
      brandId,
      salePrice,
      discountPercent = 0,
      description,
      name,
      originalPrice,
      stock = 0,
    } = body;

    const category = await this._categoryRepository.findOne({
      filter: { _id: categoryId, brandsId: { $elemMatch: { $eq: brandId } } },
    });

    if (!category) {
      throw new NotFoundException(
        this._i18n.t("product.errors.categoryBrandMismatch"),
      );
    }

    const finalPrice = this._calcPrice({ salePrice, discountPercent });

    const productId = new Types.ObjectId();

    let image!: string;
    if (files.attachment?.length) {
      image = await this._cloudService.uploadAssetWithSize({
        file: files.attachment[0],
        path: `${this._ProductFolderName}/${productId}`,
      });
    }

    let gallery!: string[];
    if (files.gallery?.length) {
      gallery = await this._cloudService.uploadAssetsWithSize({
        files: files.gallery,
        path: `${this._ProductFolderName}/${productId}/gallery`,
      });
    }

    let product: HProduct | undefined | null;

    try {
      product = await this._productRepository.createOne({
        data: {
          _id: productId,
          name,
          description,
          brandId,
          categoryId,
          discountPercent,
          salePrice,
          finalPrice,
          ...(image ? { image } : {}),
          ...(gallery?.length > 0 ? { gallery } : {}),
          originalPrice,
          stock,
          createdBy: user._id,
        },
      });
    } catch (error) {
      await this._cloudService.deleteFileDir({
        prefix: `${this._ProductFolderName}/${productId}`,
      });

      throw error;
    }

    return product.toJSON();
  }

  async update({
    body,
    params,
    user,
    files,
  }: {
    body: UpdateProductDto;
    params: ProductIdDto;
    user: HUser;
    files: {
      attachment?: FileType[];
      gallery?: FileType[];
    };
  }): Promise<IProduct> {
    let {
      name,
      description,
      stock,
      discountPercent,
      salePrice,
      originalPrice,
      brandId,
      categoryId,
      removeGallery = [],
      notifyUsers = [],
      removeNotifyUsers = [],
      removeImage = false,
    } = body;

    const { productId } = params;

    const hasFiles = !!(files?.attachment?.length || files?.gallery?.length);

    if (!hasUpdateData(body, hasFiles)) {
      throw new BadRequestException(this._i18n.t("validation.emptyUpdate"));
    }

    const existingProduct = await this._productRepository.findOne({
      filter: {
        _id: productId,
      },
    });

    if (!existingProduct) {
      throw new NotFoundException(this._i18n.t("product.errors.notFound"));
    }

    discountPercent = discountPercent ?? existingProduct.discountPercent ?? 0;
    salePrice = salePrice ?? existingProduct.salePrice;
    originalPrice = originalPrice ?? existingProduct.originalPrice;

    if (salePrice < originalPrice) {
      throw new BadRequestException(
        this._i18n.t("product.errors.salePriceTooLow"),
      );
    }

    const finalPrice = this._calcPrice({ salePrice, discountPercent });

    if (categoryId || brandId) {
      brandId = brandId ?? (existingProduct.brandId as string);
      categoryId = categoryId ?? (existingProduct.categoryId as string);
      if (!(
        existingProduct.brandId.toString() == brandId &&
        existingProduct.categoryId.toString() == categoryId
      )) {
        const category = await this._categoryRepository.findOne({
          filter: {
            _id: categoryId ?? (existingProduct.categoryId as Types.ObjectId),
            brandsId: brandId ?? (existingProduct.brandId as Types.ObjectId),
          },
        });

        if (!category) {
          throw new NotFoundException(
            this._i18n.t("product.errors.categoryBrandMismatch"),
          );
        }
      }
    }

    if (notifyUsers.length) {
      const count = await this._userRepository.countDocuments({
        filter: { _id: { $in: notifyUsers } },
      });

      if (count !== notifyUsers.length) {
        throw new NotFoundException(
          this._i18n.t("product.errors.usersNotFound"),
        );
      }
    }

    removeGallery = removeGallery.filter((key) =>
      existingProduct.gallery?.includes(key),
    );

    const galleryLength =
      (existingProduct.gallery?.length ?? 0) -
      removeGallery.length +
      (files.gallery?.length ?? 0);

    if (galleryLength > this._MAX_PRODUCT_GALLERY_IMAGES) {
      throw new BadRequestException(
        this._i18n.t("product.errors.galleryLimit", {
          args: { max: this._MAX_PRODUCT_GALLERY_IMAGES },
        }),
      );
    }

    let oldImage: string | undefined;
    let image!: string | undefined;

    if (files?.attachment?.length) {
      removeImage = false;
      oldImage = existingProduct.image;

      image = await this._cloudService.uploadAssetWithSize({
        path: `${this._ProductFolderName}/${existingProduct._id}`,
        file: files.attachment[0],
      });
    } else if (removeImage) {
      oldImage = existingProduct.image;
    }

    let gallery: string[] | undefined = [];

    if (files.gallery?.length) {
      gallery = await this._cloudService.uploadAssetsWithSize({
        path: `${this._ProductFolderName}/${existingProduct._id}/gallery`,
        files: files.gallery,
      });
    }

    const addedUsers = notifyUsers.map((id) => toObjectId({ id }));
    const removedUsers = removeNotifyUsers.map((id) => toObjectId({ id }));

    let doc: HProduct | undefined | null;

    try {
      doc = await this._productRepository.findOneAndUpdate({
        filter: {
          _id: existingProduct._id,
        },
        update: [
          {
            $set: {
              updatedBy: user._id,
              ...(name && { name }),
              ...(description && { description }),
              discountPercent,
              salePrice,
              originalPrice,
              finalPrice,
              ...(stock !== undefined && { stock }),
              ...(brandId && { brandId: toObjectId({ id: brandId }) }),
              ...(categoryId && { categoryId: toObjectId({ id: categoryId }) }),
              ...(image && { image }),
              gallery: {
                $setUnion: [
                  {
                    $setDifference: [
                      { $ifNull: ["$gallery", []] },
                      removeGallery,
                    ],
                  },
                  gallery ?? [],
                ],
              },
              notifyUsers: {
                $setUnion: [
                  {
                    $setDifference: [
                      { $ifNull: ["$notifyUsers", []] },
                      removedUsers,
                    ],
                  },
                  addedUsers,
                ],
              },
            },
          },
          ...(removeImage && !image ? [{ $unset: "image" }] : []),
        ],
        options: { populate: productPopulate },
      });
    } catch (error) {
      await this._removeAttachments({ image, gallery });

      throw error;
    }

    if (!doc) {
      await this._removeAttachments({ image, gallery });

      throw new BadRequestException(
        this._i18n.t("product.errors.updateFailed"),
      );
    }

    await this._removeAttachments({ image: oldImage, gallery: removeGallery });

    return doc.toJSON();
  }

  async findAll({
    query,
  }: {
    query: FindAllProductQueryDto;
  }): Promise<IPaginate<IProduct>> {
    return this._paginateProducts({ filter: {}, query });
  }

  async findAllForAdmin({
    query,
  }: {
    query: AdminFindAllProductQueryDto;
  }): Promise<IPaginate<IProduct>> {
    return this._paginateProducts({
      filter: adminDeletedFilter(query.deleted),
      query,
      isAdmin: true,
    });
  }

  async findOne({ params }: { params: ProductIdDto }): Promise<IProduct> {
    return this._findProductById({ productId: params.productId });
  }

  async findOneForAdmin({
    params,
  }: {
    params: ProductIdDto;
  }): Promise<IProduct> {
    return this._findProductById({
      productId: params.productId,
      isAdmin: true,
    });
  }

  async freeze({ params, user }: { params: ProductIdDto; user: HUser }) {
    const { productId } = params;

    const product = await this._productRepository.findOneAndUpdate({
      filter: { _id: productId },
      update: { deletedAt: new Date(), deletedBy: user._id },
    });

    if (!product) {
      throw new NotFoundException(this._i18n.t("product.errors.notFound"));
    }
  }

  async restore({
    params,
    user,
  }: {
    params: ProductIdDto;
    user: HUser;
  }): Promise<IProduct> {
    const { productId } = params;

    const product = await this._productRepository.findOneAndUpdate({
      filter: {
        _id: productId,
        paranoid: false,
      },
      update: {
        restoredAt: new Date(),
        restoredBy: user._id,
        $unset: { deletedAt: 1, deletedBy: 1 },
      },
      options: { populate: productPopulate },
    });

    if (!product) {
      throw new NotFoundException(this._i18n.t("product.errors.notFound"));
    }

    return product.toJSON();
  }

  async hardDelete({ params }: { params: ProductIdDto }) {
    const { productId } = params;

    const product = await this._productRepository.findOneAndDelete({
      filter: { _id: productId },
    });

    if (!product) {
      throw new NotFoundException(this._i18n.t("product.errors.notFound"));
    }

    await this._cloudService.deleteFileDir({
      prefix: `${this._ProductFolderName}/${product._id}`,
    });
  }
}
