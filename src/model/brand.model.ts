import { MongooseModule, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import { IBrand } from "../common/interface/brand.interface.js";
import { IUser } from "../common/interface/user.interface.js";
import { generateSlug } from "../common/utils/slug.js";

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

  @Prop({ type: String, minLength: 2, maxLength: 60 })
  slug: string;

  @Prop({ type: String, required: true })
  image: string;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true })
  createdBy: Types.ObjectId | IUser;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: "User" })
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
      brandSchema.pre(["find", "findOne", "countDocuments"], async function () {
        const query = this.getFilter();

        if (query.paranoid != false) {
          this.setQuery({
            ...query,
            status: { $ne: DeleteStatusEnum.ARCHIVE },
          });
        }
      });

      brandSchema.pre(
        ["updateOne", "updateMany", "findOneAndUpdate"],
        async function () {
          const query = this.getFilter();
          const rawUpdate = this.getUpdate();

          if (Array.isArray(rawUpdate)) {
            if (query.paranoid != false)
              this.setQuery({
                ...query,
                status: { $ne: DeleteStatusEnum.ARCHIVE },
              });
            return;
          }

          const update = rawUpdate as HBrand;

          if (update.name) {
            this.setUpdate({ ...update, slug: generateSlug(update.name) });
          }

          if (update.status == DeleteStatusEnum.ACTIVE) {
            this.setQuery({
              ...query,
              status: { $eq: DeleteStatusEnum.ARCHIVE },
            });
          } else if (update.status == DeleteStatusEnum.ARCHIVE) {
            this.setQuery({
              ...query,
              status: { $eq: DeleteStatusEnum.ACTIVE },
            });
          }

          const hasStatus = update.status !== undefined;

          if (!hasStatus && query.paranoid != false) {
            this.setQuery({
              ...query,
              status: { $ne: DeleteStatusEnum.ARCHIVE },
            });
          }
        },
      );

      brandSchema.pre(
        ["deleteOne", "deleteMany", "findOneAndDelete"],
        async function () {
          const query = this.getFilter();

          if (!query.force) {
            this.setQuery({
              ...query,
              status: { $eq: DeleteStatusEnum.ARCHIVE },
            });
          }
        },
      );

      brandSchema.pre("save", async function () {
        if (this.isModified("name")) {
          this.slug = generateSlug(this.name);
        }
      });

      return brandSchema;
    },
  },
]);
