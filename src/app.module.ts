import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_PIPE } from "@nestjs/core";
import {
  AcceptLanguageLocaleResolver,
  I18nModule,
  I18nValidationPipe,
  JsonI18nLoader,
} from "@nestjs/i18n";
import { MongooseModule } from "@nestjs/mongoose";
import { Connection } from "mongoose";
import { join } from "node:path";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { SharedAuthModule } from "./common/module/auth/auth.module.js";
import { CloudModule } from "./common/module/cloud/cloud.module.js";
import { LanguageHeaderResolver } from "./common/resolvers/language-header.resolver.js";
import { UserLanguageResolver } from "./common/resolvers/user-language.resolver.js";
import { envSchema, type Env } from "./config/env.validation.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { BrandModule } from "./modules/brand/brand.module.js";
import { CartModule } from "./modules/cart/cart.module.js";
import { CategoryModule } from "./modules/category/category.module.js";
import { CouponModule } from "./modules/coupon/coupon.module.js";
import { ProductModule } from "./modules/product/product.module.js";
import { UserModule } from "./modules/user/user.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV ?? "development"}`,
      validationSchema: envSchema,
    }),
    I18nModule.forRoot({
      defaultLocale: "en",
      loader: new JsonI18nLoader({ path: join(import.meta.dirname, "i18n") }),
      resolvers: [
        new LanguageHeaderResolver(),
        new UserLanguageResolver(),
        new AcceptLanguageLocaleResolver(),
      ],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        uri: config.get("DB_URL_ATLAS", { infer: true }),
        onConnectionCreate: (connection: Connection) => {
          connection.on("connected", () =>
            console.log("DB connected successfully ✔"),
          );
          connection.on("open", () => console.log("open"));
          connection.on("disconnected", () => console.log("disconnected"));
          connection.on("reconnected", () => console.log("reconnected"));
          connection.on("disconnecting", () => console.log("disconnecting"));

          return connection;
        },
      }),
    }),
    SharedAuthModule,
    CloudModule,
    AuthModule,
    UserModule,
    BrandModule,
    CategoryModule,
    ProductModule,
    CartModule,
    CouponModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_PIPE,
      useValue: new I18nValidationPipe({
        whitelist: true,
        stopAtFirstError: true,
      }),
    },
  ],
})
export class AppModule {}
