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
import { ICategory } from "../../common/interface/category.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import type { FileType } from "../../common/types/multer.types.js";
import {
  createUploader,
  fileValidation,
} from "../../common/utils/multer/multer.js";
import type { HUser } from "../../model/user.model.js";
import * as dto from "./category.dto.js";
import { CategoryService } from "./category.service.js";

@Controller("category")
export class CategoryController {
  constructor(
    private readonly _categoryService: CategoryService,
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
    @Body() body: dto.CreateCategoryDto,
  ): Promise<IResponse<ICategory>> {
    const category = await this._categoryService.create({ body, user, file });

    return {
      message: this._i18n.t("category.success.created"),
      data: category,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin")
  async findAllForAdmin(
    @Query() query: dto.AdminFindAllCategoryQueryDto,
  ): Promise<IResponse<IPaginate<ICategory>>> {
    const categories = await this._categoryService.findAllForAdmin({ query });

    return {
      message: this._i18n.t("category.success.listed"),
      data: categories,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin/:categoryId")
  async findOneForAdmin(
    @Param() params: dto.CategoryIdDto,
  ): Promise<IResponse<ICategory>> {
    const category = await this._categoryService.findOneForAdmin({ params });

    return {
      message: this._i18n.t("category.success.retrieved"),
      data: category,
    };
  }

  @Get()
  async findAll(
    @Query() query: dto.FindAllCategoryQueryDto,
  ): Promise<IResponse<IPaginate<ICategory>>> {
    const data = await this._categoryService.findAll({ query });

    return { message: this._i18n.t("category.success.listed"), data };
  }

  @Get(":categoryId")
  async findOne(
    @Param() params: dto.CategoryIdDto,
  ): Promise<IResponse<ICategory>> {
    const category = await this._categoryService.findOne({ params });

    return {
      message: this._i18n.t("category.success.retrieved"),
      data: category,
    };
  }

  @UseInterceptors(
    FileInterceptor("attachment", createUploader()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Patch(":categoryId")
  async update(
    @Param() params: dto.CategoryIdDto,
    @Body() body: dto.UpdateCategoryDto,
    @UploadedFile(new ParseFilePipe({ fileIsRequired: false })) file: FileType,
    @User() user: HUser,
  ): Promise<IResponse<ICategory>> {
    const category = await this._categoryService.update({
      params,
      body,
      user,
      file,
    });

    return {
      message: this._i18n.t("category.success.updated"),
      data: category,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":categoryId/freeze")
  async freeze(
    @Param() params: dto.CategoryIdDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this._categoryService.freeze({ params, user });
    return { message: this._i18n.t("category.success.archived") };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":categoryId/restore")
  async restore(
    @Param() params: dto.CategoryIdDto,
    @User() user: HUser,
  ): Promise<IResponse<ICategory>> {
    const category = await this._categoryService.restore({ params, user });

    return {
      message: this._i18n.t("category.success.restored"),
      data: category,
    };
  }

  @Auth(RoleEnum.ADMIN)
  @Delete(":categoryId/hard-delete")
  async hardDelete(
    @Param() params: dto.CategoryIdDto,
  ): Promise<IResponse<ICategory>> {
    await this._categoryService.hardDelete({ params });

    return { message: this._i18n.t("category.success.deleted") };
  }
}
