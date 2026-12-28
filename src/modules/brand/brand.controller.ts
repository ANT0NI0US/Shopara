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
import { IBrand } from "../../common/interface/brand.interface.js";
import { IPaginate } from "../../common/interface/paginate.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import type { FileType } from "../../common/types/multer.types.js";
import {
  createUploader,
  fileValidation,
} from "../../common/utils/multer/multer.js";
import type { HUser } from "../../model/user.model.js";
import * as dto from "./brand.dto.js";
import { BrandService } from "./brand.service.js";

@Controller("brand")
export class BrandController {
  constructor(
    private readonly _brandService: BrandService,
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
    @Body() body: dto.CreateBrandDto,
  ): Promise<IResponse<IBrand>> {
    const brand = await this._brandService.create({ body, user, file });

    return { message: this._i18n.t("brand.success.created"), data: brand };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin")
  async findAllForAdmin(
    @Query() query: dto.AdminFindAllBrandQueryDto,
  ): Promise<IResponse<IPaginate<IBrand>>> {
    const brands = await this._brandService.findAllForAdmin({ query });

    return { message: this._i18n.t("brand.success.listed"), data: brands };
  }

  @Auth(RoleEnum.ADMIN)
  @Get("admin/:brandId")
  async findOneForAdmin(
    @Param() params: dto.FindOneBrandParamDto,
  ): Promise<IResponse<IBrand>> {
    const brand = await this._brandService.findOneForAdmin({ params });

    return { message: this._i18n.t("brand.success.retrieved"), data: brand };
  }

  @Get()
  async findAll(
    @Query() query: dto.FindAllBrandQueryDto,
  ): Promise<IResponse<IPaginate<IBrand>>> {
    const data = await this._brandService.findAll({ query });

    return { message: this._i18n.t("brand.success.listed"), data };
  }

  @Get(":brandId")
  async findOne(
    @Param() params: dto.FindOneBrandParamDto,
  ): Promise<IResponse<IBrand>> {
    const brand = await this._brandService.findOne({ params });

    return { message: this._i18n.t("brand.success.retrieved"), data: brand };
  }

  @UseInterceptors(
    FileInterceptor("attachment", createUploader()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Auth(RoleEnum.ADMIN)
  @Patch(":brandId")
  async update(
    @Param() params: dto.UpdateBrandParamDto,
    @Body() body: dto.UpdateBrandDto,
    @UploadedFile() file: FileType,
    @User() user: HUser,
  ): Promise<IResponse<IBrand>> {
    const brand = await this._brandService.update({ params, body, user, file });

    return { message: this._i18n.t("brand.success.updated"), data: brand };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":brandId/freeze")
  async freeze(
    @Param() params: dto.FreezeBrandParamDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this._brandService.freeze({ params, user });
    return { message: this._i18n.t("brand.success.archived") };
  }

  @Auth(RoleEnum.ADMIN)
  @Patch(":brandId/restore")
  async restore(
    @Param() params: dto.RestoreBrandParamDto,
    @User() user: HUser,
  ): Promise<IResponse<IBrand>> {
    const brand = await this._brandService.restore({ params, user });

    return { message: this._i18n.t("brand.success.restored"), data: brand };
  }

  @Auth(RoleEnum.ADMIN)
  @Delete(":brandId/hard-delete")
  async hardDelete(
    @Param() params: dto.HardDeleteBrandParamDto,
  ): Promise<IResponse<IBrand>> {
    await this._brandService.hardDelete({ params });

    return { message: this._i18n.t("brand.success.deleted") };
  }
}
