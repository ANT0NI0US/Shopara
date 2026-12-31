import { Module } from "@nestjs/common";
import { CartService } from "./cart.service.js";
import { CartController } from "./cart.controller.js";
import { ProductRepository } from "../../common/repository/product.repository.js";
import { CartRepository } from "../../common/repository/cart.repository.js";
import { ProductModel } from "../../model/product.model.js";
import { CartModel } from "../../model/cart.model.js";

@Module({
  imports: [ProductModel, CartModel],
  controllers: [CartController],
  providers: [CartService, ProductRepository, CartRepository],
})
export class CartModule {}
