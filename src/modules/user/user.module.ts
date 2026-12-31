import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from "@nestjs/common";
import { preAuthMiddleware } from "../../common/middleware/authentication.middleware.js";
import { CloudModule } from "../../common/module/cloud/cloud.module.js";
import { UserController } from "./user.controller.js";
import { UserService } from "./user.service.js";

@Module({
  imports: [CloudModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(preAuthMiddleware()).forRoutes({
      method: RequestMethod.ALL,
      path: "user/{*path}",
    });
  }
}
