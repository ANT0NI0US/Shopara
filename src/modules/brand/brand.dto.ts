import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { IsIn, IsOptional, IsString, Length } from "class-validator";
import { DeleteStatusEnum } from "../../common/enum/status.enum.js";
import { IBrand } from "../../common/interface/brand.interface.js";
import { IsIdField, IsLimit, IsPage } from "../../common/validation.js";
import { PAGINATION } from "../../common/constants/pagination.constants.js";

export class CreateBrandDto implements Partial<IBrand> {
  @Length(2, 50)
  @IsString()
  name: string;
}

export class UpdateBrandDto extends PartialType(CreateBrandDto) {}

export class UpdateBrandParamDto {
  @IsIdField("brand")
  brandId: string;
}

export class FindAllBrandQueryDto {
  @IsPage()
  page: number = PAGINATION.PAGE_DEFAULT;

  @IsLimit()
  limit: number = PAGINATION.LIMIT_DEFAULT;

  @IsOptional()
  @IsString()
  search?: string;
}

export class AdminFindAllBrandQueryDto extends FindAllBrandQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsIn([DeleteStatusEnum.ACTIVE, DeleteStatusEnum.ARCHIVE])
  status?: DeleteStatusEnum;
}

export class FindOneBrandParamDto extends UpdateBrandParamDto {}

export class FreezeBrandParamDto extends UpdateBrandParamDto {}

export class RestoreBrandParamDto extends UpdateBrandParamDto {}

export class HardDeleteBrandParamDto extends UpdateBrandParamDto {}
