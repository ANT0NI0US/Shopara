import { MongooseModule, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import { IBrand } from "../common/interface/brand.interface.js";
import { ICategory } from "../common/interface/category.interface.js";
import { IUser } from "../common/interface/user.interface.js";
import { slugPlugin } from "../common/plugins/slug.plugin.js";
import { softDeletePlugin } from "../common/plugins/soft-delete.plugin.js";
import { Brand } from "./brand.model.js";
import { User } from "./user.model.js";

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
export class Category implements ICategory {
  @Prop({
    type: String,
    required: true,
    minLength: 2,
    maxLength: 50,
    unique: true,
  })
  name: string;

  @Prop({ type: String, minLength: 2, maxLength: 60, required: true })
  slug: string;

  @Prop({ type: String, required: true })
  image: string;

  @Prop({
    type: [{ type: mongoose.Types.ObjectId, ref: Brand.name }],
    default: [],
  })
  brandsId: Types.ObjectId[] | IBrand[];

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: User.name,
    required: true,
  })
  createdBy: Types.ObjectId | IUser;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: User.name })
  updatedBy?: Types.ObjectId | IUser | undefined;

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;
}

const categorySchema = SchemaFactory.createForClass(Category);

export type HCategory = HydratedDocument<ICategory>;

export const CategoryModel = MongooseModule.forFeatureAsync([
  {
    name: Category.name,
    useFactory: () => {
      categorySchema.plugin(softDeletePlugin);
      categorySchema.plugin(slugPlugin);

      return categorySchema;
    },
  },
]);
