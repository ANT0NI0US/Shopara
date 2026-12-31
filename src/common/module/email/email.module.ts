import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer from "nodemailer";
import { Env } from "../../../config/env.validation.js";
import { CacheModule } from "../cache/cache.module.js";
import { SecurityModule } from "../security/security.module.js";
import { EMAIL_TRANSPORTER } from "./email.constants.js";
import { EmailService } from "./email.service.js";

@Module({
  imports: [CacheModule, SecurityModule],
  providers: [
    {
      provide: EMAIL_TRANSPORTER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        nodemailer.createTransport({
          service: "gmail",
          secure: true,
          auth: {
            user: config.get("APP_EMAIL", { infer: true }),
            pass: config.get("APP_PASSWORD", { infer: true }),
          },
        }),
    },
    EmailService,
  ],
  exports: [EmailService],
})
export class EmailModule {}
