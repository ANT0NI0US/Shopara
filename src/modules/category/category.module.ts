import { Module } from "@nestjs/common";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { BrandModel } from "../../model/brand.model.js";
import { CategoryModel } from "../../model/category.model.js";
import { CategoryController } from "./category.controller.js";
import { CategoryService } from "./category.service.js";

@Module({
  imports: [CategoryModel, BrandModel, CloudModule],
  controllers: [CategoryController],
  providers: [CategoryService, CategoryRepository, BrandRepository],
})
export class CategoryModule {}
