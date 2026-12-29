import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Product } from "../../model/product.model.js";
import { IProduct } from "../interface/product.interface.js";
import { DatabaseRepository } from "./base.repository.js";

@Injectable()
export class ProductRepository extends DatabaseRepository<IProduct> {
  constructor(
    @InjectModel(Product.name)
    protected override readonly model: Model<IProduct>,
  ) {
    super(model);
  }
}
