import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { IsIn, IsOptional, IsString, Length } from "class-validator";
import { PAGINATION } from "../../common/constants/pagination.constants.js";
import { DeleteStatusEnum } from "../../common/enum/status.enum.js";
import { ICategory } from "../../common/interface/category.interface.js";
import {
  IsIdArrayField,
  IsIdField,
  IsLimit,
  IsPage,
} from "../../common/validation.js";

export class CategoryIdDto {
  @IsIdField("category")
  categoryId: string;
}

export class CreateCategoryDto implements Partial<ICategory> {
  @Length(2, 50)
  @IsString()
  name: string;

  @IsIdArrayField("brand")
  brandsId?: string[];
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {
  @IsIdArrayField("brand")
  removeBrandsId?: string[];
}

export class FindAllCategoryQueryDto {
  @IsPage()
  page: number = PAGINATION.PAGE_DEFAULT;

  @IsLimit()
  limit: number = PAGINATION.LIMIT_DEFAULT;

  @IsOptional()
  @IsString()
  search?: string;
}

export class AdminFindAllCategoryQueryDto extends FindAllCategoryQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsIn([DeleteStatusEnum.ACTIVE, DeleteStatusEnum.ARCHIVE])
  status?: DeleteStatusEnum;
}
