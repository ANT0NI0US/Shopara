import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Category } from "../../model/category.model.js";
import { ICategory } from "../interface/category.interface.js";
import { DatabaseRepository } from "./base.repository.js";

@Injectable()
export class CategoryRepository extends DatabaseRepository<ICategory> {
  constructor(
    @InjectModel(Category.name)
    protected override readonly model: Model<ICategory>,
  ) {
    super(model);
  }
}
