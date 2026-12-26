import { S3Client } from "@aws-sdk/client-s3";
import { MiddlewareConsumer, Module, RequestMethod } from "@nestjs/common";
import { preAuthMiddleware } from "../../common/middleware/authentication.middleware.js";
import { CloudService } from "../../common/service/cloud.service.js";
import { UserController } from "./user.controller.js";
import { UserService } from "./user.service.js";

@Module({
  controllers: [UserController],
  providers: [UserService, CloudService, S3Client],
})
export class UserModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(preAuthMiddleware()).forRoutes({
      method: RequestMethod.ALL,
      path: "user/{*path}",
    });
  }
}
