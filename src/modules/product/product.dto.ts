import { PartialType } from "@nestjs/mapped-types";
import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  Min,
} from "class-validator";
import {
  AdminPaginationQueryDto,
  PaginationQueryDto,
} from "../../common/dto/pagination.dto.js";
import { IsGTE } from "../../common/decorator/gte.decorator.js";
import { IProduct } from "../../common/interface/product.interface.js";
import {
  IsIdArrayField,
  IsIdField,
  ToBoolean,
  ToUniqueArray,
} from "../../common/validation.js";

export class ProductIdDto {
  @IsIdField("product")
  productId: string;
}

export class CreateProductDto implements Partial<IProduct> {
  @Length(2, 50)
  @IsString()
  name: string;

  @Length(10, 250)
  @IsString()
  description: string;

  @Type(() => Number)
  @Min(0)
  @IsNumber()
  stock: number;

  @Type(() => Number)
  @Min(0)
  @IsNumber()
  originalPrice: number;

  @Type(() => Number)
  @Min(0)
  @IsNumber()
  @IsGTE("originalPrice")
  salePrice: number;

  @Type(() => Number)
  @Max(100)
  @Min(0)
  @IsNumber()
  discountPercent?: number;

  @IsIdField("category")
  categoryId: string;

  @IsIdField("brand")
  brandId: string;
}

export class UpdateProductDto extends PartialType(CreateProductDto, {
  skipNullProperties: false,
}) {
  @IsIdArrayField("user")
  notifyUsers?: string[] | undefined;

  @IsIdArrayField("user")
  removeNotifyUsers?: string[] | undefined;

  @IsArray()
  @ToUniqueArray()
  @IsString({ each: true })
  @IsOptional()
  removeGallery?: string[] | undefined;

  @ToBoolean()
  @IsBoolean()
  @IsOptional()
  removeImage: boolean;
}

export class FindAllProductQueryDto extends PaginationQueryDto {}

export class AdminFindAllProductQueryDto extends AdminPaginationQueryDto {}
