import { Module } from "@nestjs/common";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { BrandRepository } from "../../common/repository/brand.repository.js";
import { BrandModel } from "../../model/brand.model.js";
import { BrandController } from "./brand.controller.js";
import { BrandService } from "./brand.service.js";

@Module({
  imports: [BrandModel, CloudModule],
  controllers: [BrandController],
  providers: [BrandService, BrandRepository],
})
export class BrandModule {}
