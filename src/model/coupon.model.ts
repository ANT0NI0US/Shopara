import {
  MongooseModule,
  Prop,
  raw,
  Schema,
  SchemaFactory,
} from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { CouponTypeEnum } from "../common/enum/coupon.enum.js";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import {
  ICoupon,
  type ICouponUsage,
} from "../common/interface/coupon.interface.js";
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
export class Coupon implements ICoupon {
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

  @Prop({ type: Number, enum: CouponTypeEnum, required: true })
  type: CouponTypeEnum;

  @Prop({ type: Number, min: 1, required: true })
  discount: number;

  @Prop({ type: Date, required: true })
  startDate: Date;

  @Prop({ type: Date, required: true })
  endDate: Date;

  @Prop({ type: Number, min: 1, required: true })
  maxGlobalUses: number;

  @Prop({ type: Number, min: 1, default: 1 })
  maxUsesPerUser: number;

  @Prop({
    type: [
      raw({
        _id: false,
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: User.name,
          required: true,
        },
        orderId: { type: mongoose.Schema.Types.ObjectId, required: true },
        time: { type: Date, default: Date.now },
      }),
    ],
    default: [],
  })
  usedBy: ICouponUsage[];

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

const couponSchema = SchemaFactory.createForClass(Coupon);

export type HCoupon = HydratedDocument<ICoupon>;

export const CouponModel = MongooseModule.forFeatureAsync([
  {
    name: Coupon.name,
    useFactory: () => {
      couponSchema.plugin(softDeletePlugin);
      couponSchema.plugin(slugPlugin);

      return couponSchema;
    },
  },
]);
