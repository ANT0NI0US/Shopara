import { Module } from "@nestjs/common";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { CategoryRepository } from "../../common/repository/category.repository.js";
import { ProductRepository } from "../../common/repository/product.repository.js";
import { BrandModel } from "../../model/brand.model.js";
import { CategoryModel } from "../../model/category.model.js";
import { ProductModel } from "../../model/product.model.js";
import { ProductController } from "./product.controller.js";
import { ProductService } from "./product.service.js";

@Module({
  imports: [ProductModel, BrandModel, CategoryModel, CloudModule],
  controllers: [ProductController],
  providers: [
    ProductService,
    ProductRepository,
    BrandRepository,
    CategoryRepository,
  ],
})
export class ProductModule {}
