import { MongooseModule, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import { IBrand } from "../common/interface/brand.interface.js";
import { ICategory } from "../common/interface/category.interface.js";
import { IProduct } from "../common/interface/product.interface.js";
import { IUser } from "../common/interface/user.interface.js";
import { slugPlugin } from "../common/plugins/slug.plugin.js";
import { softDeletePlugin } from "../common/plugins/soft-delete.plugin.js";
import { Category } from "./category.model.js";
import { User } from "./user.model.js";
import { Brand } from "./brand.model.js";

@Schema({
  timestamps: true,
  toJSON: {
    virtuals: true,
  },
  toObject: { virtuals: true },
  strict: true,
  strictQuery: true,
  optimisticConcurrency: true,
  autoIndex: true,
})
export class Product implements IProduct {
  @Prop({
    type: String,
    required: true,
    minLength: 2,
    maxLength: 50,
  })
  name: string;

  @Prop({ type: String, minLength: 10, maxLength: 250, required: true })
  description: string;

  @Prop({ type: String, minLength: 2, maxLength: 60, required: true })
  slug: string;

  @Prop({ type: String })
  image?: string | undefined;

  @Prop({ type: [String], default: [] })
  gallery?: string[] | undefined;

  @Prop({ type: Number, min: 0, required: true })
  stock: number;

  @Prop({ type: Number, min: 0, max: 5, default: 0 })
  rating?: number | undefined;

  @Prop({ type: Number, min: 0, required: true })
  originalPrice: number;

  @Prop({ type: Number, min: 0, required: true })
  salePrice: number;

  @Prop({ type: Number, min: 0, max: 100, default: 0 })
  discountPercent?: number | undefined;

  @Prop({ type: Number, min: 0, required: true })
  finalPrice: number;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  categoryId: Types.ObjectId | ICategory;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: Brand.name,
    required: true,
  })
  brandId: Types.ObjectId | IBrand;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: User.name,
    required: true,
  })
  createdBy: Types.ObjectId | IUser;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: User.name })
  updatedBy?: Types.ObjectId | IUser | undefined;

  @Prop({
    type: [{ type: mongoose.Types.ObjectId, ref: User.name }],
    default: [],
  })
  notifyUsers?: Types.ObjectId[] | IUser[] | undefined;

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;
}

const productSchema = SchemaFactory.createForClass(Product);

export type HProduct = HydratedDocument<IProduct>;

export const ProductModel = MongooseModule.forFeatureAsync([
  {
    name: Product.name,
    useFactory: () => {
      productSchema.plugin(softDeletePlugin);
      productSchema.plugin(slugPlugin);

      return productSchema;
    },
  },
]);
