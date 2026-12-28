import { S3Client } from "@aws-sdk/client-s3";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Env } from "../../../config/env.validation.js";
import { CloudService } from "./cloud.service.js";

@Module({
  providers: [
    {
      provide: S3Client,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new S3Client({
          region: config.get("AWS_REGION", { infer: true }),
          credentials: {
            accessKeyId: config.get("AWS_ACCESS_KEY_ID", { infer: true }),
            secretAccessKey: config.get("AWS_ACCESS_SECRET_KEY", {
              infer: true,
            }),
          },
        }),
    },
    CloudService,
  ],
  exports: [CloudService],
})
export class CloudModule {}
