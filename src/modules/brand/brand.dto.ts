import { PartialType } from "@nestjs/mapped-types";
import { IsString, Length } from "class-validator";
import {
  AdminPaginationQueryDto,
  PaginationQueryDto,
} from "../../common/dto/pagination.dto.js";
import { IBrand } from "../../common/interface/brand.interface.js";
import { IsIdField } from "../../common/validation.js";

export class BrandIdDto {
  @IsIdField("brand")
  brandId: string;
}

export class CreateBrandDto implements Partial<IBrand> {
  @Length(2, 50)
  @IsString()
  name: string;
}

export class UpdateBrandDto extends PartialType(CreateBrandDto, {
  skipNullProperties: false,
}) {}

export class FindAllBrandQueryDto extends PaginationQueryDto {}

export class AdminFindAllBrandQueryDto extends AdminPaginationQueryDto {}
