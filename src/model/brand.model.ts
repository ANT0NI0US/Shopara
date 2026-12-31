import { MongooseModule, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import { IBrand } from "../common/interface/brand.interface.js";
import { IUser } from "../common/interface/user.interface.js";
import { slugPlugin } from "../common/plugins/slug.plugin.js";
import { softDeletePlugin } from "../common/plugins/soft-delete.plugin.js";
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
export class Brand implements IBrand {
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

const brandSchema = SchemaFactory.createForClass(Brand);

export type HBrand = HydratedDocument<IBrand>;

export const BrandModel = MongooseModule.forFeatureAsync([
  {
    name: Brand.name,
    useFactory: () => {
      brandSchema.plugin(softDeletePlugin);
      brandSchema.plugin(slugPlugin);

      return brandSchema;
    },
  },
]);
