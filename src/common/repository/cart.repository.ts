import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Cart } from "../../model/cart.model.js";
import { ICart } from "../interface/cart.interface.js";
import { DatabaseRepository } from "./base.repository.js";

@Injectable()
export class CartRepository extends DatabaseRepository<ICart> {
  constructor(
    @InjectModel(Cart.name) protected override readonly model: Model<ICart>,
  ) {
    super(model);
  }
}
