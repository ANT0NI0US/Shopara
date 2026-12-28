import { MongooseModule, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import { IBrand } from "../common/interface/brand.interface.js";
import { ICategory } from "../common/interface/category.interface.js";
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
export class Category implements ICategory {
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

  @Prop({
    type: [{ type: mongoose.Types.ObjectId, ref: "Brand" }],
    default: [],
  })
  brandsId: Types.ObjectId[] | IBrand[];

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

const categorySchema = SchemaFactory.createForClass(Category);

export type HCategory = HydratedDocument<ICategory>;

export const CategoryModel = MongooseModule.forFeatureAsync([
  {
    name: Category.name,
    useFactory: () => {
      categorySchema.pre(
        ["find", "findOne", "countDocuments"],
        async function () {
          const query = this.getFilter();

          if (query.paranoid != false) {
            this.setQuery({
              ...query,
              status: { $ne: DeleteStatusEnum.ARCHIVE },
            });
          }
        },
      );

      categorySchema.pre(
        ["updateOne", "updateMany", "findOneAndUpdate"],
        async function () {
          const query = this.getFilter();
          const rawUpdate = this.getUpdate();

          if (Array.isArray(rawUpdate)) {
            this.setUpdate(
              rawUpdate.map((stage) =>
                "$set" in stage && typeof stage.$set?.name === "string"
                  ? {
                      ...stage,
                      $set: {
                        ...stage.$set,
                        slug: generateSlug(stage.$set.name),
                      },
                    }
                  : stage,
              ),
            );

            if (query.paranoid != false)
              this.setQuery({
                ...query,
                status: { $ne: DeleteStatusEnum.ARCHIVE },
              });
            return;
          }

          const update = rawUpdate as HCategory;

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

      categorySchema.pre(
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

      categorySchema.pre("save", async function () {
        if (this.isModified("name")) {
          this.slug = generateSlug(this.name);
        }
      });

      return categorySchema;
    },
  },
]);
