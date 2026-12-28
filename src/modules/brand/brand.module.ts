import { Module } from "@nestjs/common";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { BrandModel } from "../../model/brand.model.js";
import { CategoryModel } from "../../model/category.model.js";
import { BrandController } from "./brand.controller.js";
import { BrandService } from "./brand.service.js";

@Module({
  imports: [BrandModel, CategoryModel, CloudModule],
  controllers: [BrandController],
  providers: [BrandService, BrandRepository, CategoryRepository],
})
export class BrandModule {}
