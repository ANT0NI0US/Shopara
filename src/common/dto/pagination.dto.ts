import { IsBoolean, IsOptional, IsString } from "class-validator";
import { PAGINATION } from "../constants/pagination.constants.js";
import { IsLimit, IsPage, ToBoolean } from "../validation.js";

export class PaginationQueryDto {
  @IsPage()
  page: number = PAGINATION.PAGE_DEFAULT;

  @IsLimit()
  limit: number = PAGINATION.LIMIT_DEFAULT;

  @IsOptional()
  @IsString()
  search?: string;
}

export class AdminPaginationQueryDto extends PaginationQueryDto {
  @ToBoolean()
  @IsBoolean()
  @IsOptional()
  deleted?: boolean;
}
