import { BadRequestException } from "@nestjs/common";
import { t } from "@nestjs/i18n";
import {
  MongooseModule,
  Prop,
  Schema,
  SchemaFactory,
  Virtual,
} from "@nestjs/mongoose";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { LanguageEnum } from "../common/enum/language.enum.js";
import { DeleteStatusEnum } from "../common/enum/status.enum.js";
import {
  GenderEnum,
  ProviderEnum,
  RoleEnum,
} from "../common/enum/user.enum.js";
import { IUser } from "../common/interface/user.interface.js";
import { SecurityModule } from "../common/module/security/security.module.js";
import { SecurityService } from "../common/module/security/security.service.js";

@Schema({
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(doc, ret: Record<string, unknown>) {
      delete ret.password;
      return ret;
    },
  },
  toObject: { virtuals: true },
  strict: true,
  strictQuery: true,
  optimisticConcurrency: true,
  autoIndex: true,
})
export class User implements IUser {
  @Prop({ type: String, required: true, minLength: 2, maxLength: 30 })
  firstName: string;

  @Prop({
    type: String,
    required: function (this: IUser): boolean {
      return this.provider == ProviderEnum.SYSTEM;
    },
    minLength: 2,
    maxLength: 30,
  })
  lastName: string;

  @Virtual({
    set: function (this: HUser, value: string) {
      const [firstName, ...rest] = value.trim().split(/\s+/);
      this.set({ firstName, lastName: rest.join(" ") });
    },
    get: function (this: IUser) {
      return [this.firstName, this.lastName].filter(Boolean).join(" ");
    },
  })
  username?: string | undefined;

  @Prop({
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
  })
  email: string;

  @Prop({
    type: String,
    select: false,
    required: function (this: IUser): boolean {
      return this.provider == ProviderEnum.SYSTEM;
    },
  })
  password: string;

  @Prop({ type: String })
  phone: string;

  @Prop({ type: Date })
  DOB?: Date | undefined;

  @Prop({ type: Date })
  confirmEmail?: Date | undefined;

  @Prop({ type: String })
  image?: string | undefined;

  @Prop({
    type: Number,
    enum: GenderEnum,
    default: GenderEnum.MALE,
  })
  gender: GenderEnum;

  @Prop({
    type: Number,
    enum: RoleEnum,
    default: RoleEnum.USER,
  })
  role: RoleEnum;

  @Prop({
    type: Number,
    enum: ProviderEnum,
    default: ProviderEnum.SYSTEM,
  })
  provider: ProviderEnum;

  @Prop({ type: Date })
  changeCredentialsTime?: Date | undefined;

  @Prop({ type: Boolean, default: false })
  twoStepVerification?: boolean | undefined;

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;

  @Prop({ type: Date })
  changeStatusAt?: Date | undefined;

  @Prop({
    type: Number,
    enum: LanguageEnum,
    default: LanguageEnum.EN,
  })
  preferredLanguage?: LanguageEnum | undefined;

  @Prop({
    type: [{ type: mongoose.Types.ObjectId, ref: "User" }],
    default: [],
  })
  notifyUsers?: Types.ObjectId[] | IUser[] | undefined;
}

const userSchema = SchemaFactory.createForClass(User);

export type HUser = HydratedDocument<IUser>;

export const UserModel = MongooseModule.forFeatureAsync([
  {
    name: User.name,
    imports: [SecurityModule],
    useFactory: (securityService: SecurityService) => {
      // make sure that there is no password when the provider is not a ProviderEnum.SYSTEM
      userSchema.pre("validate", function () {
        if (this.provider != ProviderEnum.SYSTEM && this.password) {
          throw new BadRequestException({
            message: t("auth.errors.googleAccountPassword"),
          });
        }
      });

      // hash and encrypt the password before saving the user document
      userSchema.pre(
        "save",
        async function (this: HUser & { wasNew: boolean }) {
          this.wasNew = this.isNew;
          if (this.isModified("password")) {
            this.password = await securityService.hash({
              plainText: this.password as string,
            });
          }
        },
      );

      // userSchema.post('save', function (doc) {
      //   if ((this as HUser & { wasNew: boolean }).wasNew) {
      //     events.emailEvent.emit(enums.EventsEnum.SEND_EMAIL, {
      //       recipient: { to: configService.APP_EMAIL },
      //       subject: enums.EmailSubjectEnum.NEW_USER_REGISTERED,
      //       data: {
      //         lang: enums.LanguageEnum.EN,
      //         user: {
      //           username: this.username,
      //           email: this.email,
      //           provider: this.provider,
      //           createdAt: this.createdAt,
      //         },
      //       },
      //     });
      //   }
      // });

      // return in ["find", "findOne", "countDocuments"] only the users that are not archived unless the query has a property called "paranoid" with a value of false
      userSchema.pre(["find", "findOne", "countDocuments"], async function () {
        const query = this.getFilter();

        if (query.paranoid != false)
          this.setQuery({
            ...query,
            status: { $ne: DeleteStatusEnum.ARCHIVE },
          });
      });

      // change the status + allow update in Active documents only + change the changeStatusAt when i change in the status
      userSchema.pre(
        ["updateOne", "updateMany", "findOneAndUpdate"],
        async function () {
          const query = this.getFilter();
          const rawUpdate = this.getUpdate();

          // pipeline update is an array, spreading it below would break it, so only hide the archived users
          if (Array.isArray(rawUpdate)) {
            if (query.paranoid != false)
              this.setQuery({
                ...query,
                status: { $ne: DeleteStatusEnum.ARCHIVE },
              });
            return;
          }

          const update = rawUpdate as HUser;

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

          if (!hasStatus && query.paranoid != false)
            this.setQuery({
              ...query,
              status: { $ne: DeleteStatusEnum.ARCHIVE },
            });

          this.setUpdate({
            ...this.getUpdate(),
            ...(hasStatus ? { changeStatusAt: new Date() } : {}),
          });
        },
      );

      // hard delete when i have an archive document or when i have force:true
      userSchema.pre(
        ["deleteOne", "deleteMany", "findOneAndDelete"],
        async function () {
          const query = this.getFilter();

          if (!query.force)
            this.setQuery({
              ...query,
              status: { $eq: DeleteStatusEnum.ARCHIVE },
            });
        },
      );
      return userSchema;
    },
    inject: [SecurityService],
  },
]);
