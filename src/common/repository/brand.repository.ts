import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Brand } from "../../model/brand.model.js";
import { IBrand } from "../interface/brand.interface.js";
import { DatabaseRepository } from "./base.repository.js";

@Injectable()
export class BrandRepository extends DatabaseRepository<IBrand> {
  constructor(
    @InjectModel(Brand.name) protected override readonly model: Model<IBrand>,
  ) {
    super(model);
  }
}
