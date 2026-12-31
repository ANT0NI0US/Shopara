import {
  MongooseModule,
  Prop,
  raw,
  Schema,
  SchemaFactory,
} from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import {
  ICart,
  type ICartProduct,
} from "../common/interface/cart.interface.js";
import { IUser } from "../common/interface/user.interface.js";
import { Product } from "./product.model.js";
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
export class Cart implements ICart {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: User.name,
    required: true,
    unique: true,
  })
  userId: Types.ObjectId | IUser;

  @Prop({
    type: [
      raw({
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: Product.name,
          required: true,
        },
        quantity: { type: Number, min: 1, required: true },
      }),
    ],
    default: [],
  })
  products: ICartProduct[];
}

const cartSchema = SchemaFactory.createForClass(Cart);

export type HCart = HydratedDocument<ICart>;

export const CartModel = MongooseModule.forFeature([
  {
    name: Cart.name,
    schema: cartSchema,
  },
]);
