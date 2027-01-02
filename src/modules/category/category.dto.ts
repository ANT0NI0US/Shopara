import { PartialType } from "@nestjs/mapped-types";
import { IsString, Length } from "class-validator";
import {
  AdminPaginationQueryDto,
  PaginationQueryDto,
} from "../../common/dto/pagination.dto.js";
import { ICategory } from "../../common/interface/category.interface.js";
import { IsIdArrayField, IsIdField } from "../../common/validation.js";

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

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, {
  skipNullProperties: false,
}) {
  @IsIdArrayField("brand")
  removeBrandsId?: string[];
}

export class FindAllCategoryQueryDto extends PaginationQueryDto {}

export class AdminFindAllCategoryQueryDto extends AdminPaginationQueryDto {}
