import { Type } from "class-transformer";
import { IsIn, IsOptional, IsString } from "class-validator";
import { PAGINATION } from "../constants/pagination.constants.js";
import { DeleteStatusEnum } from "../enum/status.enum.js";
import { IsLimit, IsPage } from "../validation.js";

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
  @Type(() => Number)
  @IsOptional()
  @IsIn([DeleteStatusEnum.ACTIVE, DeleteStatusEnum.ARCHIVE])
  status?: DeleteStatusEnum;
}
