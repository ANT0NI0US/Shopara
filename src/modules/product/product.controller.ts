import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { FileFieldsInterceptor } from "@nestjs/platform-express";
import { Auth } from "../../common/decorator/auth.decorator.js";
import { User } from "../../common/decorator/user.decorator.js";
import { RoleEnum } from "../../common/enum/user.enum.js";
import { MulterInterceptor } from "../../common/interceptors/multer.interceptor.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { IProduct } from "../../common/interface/product.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import { FileType } from "../../common/types/multer.types.js";
import {
  createUploader,
  fileValidation,
} from "../../common/utils/multer/multer.js";
import type { HUser } from "../../model/user.model.js";
import {
  AdminFindAllProductQueryDto,
  CreateProductDto,
  FindAllProductQueryDto,
  ProductIdDto,
  UpdateProductDto,
} from "./product.dto.js";
import { ProductService } from "./product.service.js";

@Controller("product")
export class ProductController {
  constructor(
    private readonly productService: ProductService,
    private readonly _i18n: I18nService,
  ) {}

  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "attachment", maxCount: 1 },
        { name: "gallery", maxCount: 5 },
      ],
      createUploader(),
    ),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Post()
  async create(
    @Body() body: CreateProductDto,
    @UploadedFiles()
    files: {
      attachment?: FileType[];
      gallery?: FileType[];
    },
    @User() user: HUser,
  ): Promise<IResponse<IProduct>> {
    const product = await this.productService.create({ body, user, files });

    return {
      message: this._i18n.t("product.success.created"),
      data: product,
    };
  }

  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: "attachment", maxCount: 1 },
        { name: "gallery", maxCount: 5 },
      ],
      createUploader(),
    ),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Patch(":productId")
  async update(
    @Body() body: UpdateProductDto,
    @UploadedFiles()
    files: {
      attachment?: FileType[];
      gallery?: FileType[];
    },
    @User() user: HUser,
    @Param() params: ProductIdDto,
  ): Promise<IResponse<IProduct>> {
    const product = await this.productService.update({
      body,
      user,
      files,
      params,
    });

    return {
      message: this._i18n.t("product.success.updated"),
      data: product,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin")
  async findAllForAdmin(
    @Query() query: AdminFindAllProductQueryDto,
  ): Promise<IResponse<IPaginate<IProduct>>> {
    const products = await this.productService.findAllForAdmin({ query });

    return {
      message: this._i18n.t("product.success.listed"),
      data: products,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin/:productId")
  async findOneForAdmin(
    @Param() params: ProductIdDto,
  ): Promise<IResponse<IProduct>> {
    const product = await this.productService.findOneForAdmin({ params });

    return {
      message: this._i18n.t("product.success.retrieved"),
      data: product,
    };
  }

  @Get()
  async findAll(
    @Query() query: FindAllProductQueryDto,
  ): Promise<IResponse<IPaginate<IProduct>>> {
    const data = await this.productService.findAll({ query });

    return { message: this._i18n.t("product.success.listed"), data };
  }

  @Get(":productId")
  async findOne(@Param() params: ProductIdDto): Promise<IResponse<IProduct>> {
    const product = await this.productService.findOne({ params });

    return {
      message: this._i18n.t("product.success.retrieved"),
      data: product,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":productId/freeze")
  async freeze(
    @Param() params: ProductIdDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this.productService.freeze({ params, user });

    return { message: this._i18n.t("product.success.archived") };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":productId/restore")
  async restore(
    @Param() params: ProductIdDto,
    @User() user: HUser,
  ): Promise<IResponse<IProduct>> {
    const product = await this.productService.restore({ params, user });

    return {
      message: this._i18n.t("product.success.restored"),
      data: product,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Delete(":productId/hard-delete")
  async hardDelete(@Param() params: ProductIdDto): Promise<IResponse> {
    await this.productService.hardDelete({ params });

    return { message: this._i18n.t("product.success.deleted") };
  }
}
