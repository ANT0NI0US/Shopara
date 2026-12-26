import { MiddlewareConsumer, Module, RequestMethod } from "@nestjs/common";
import { OAuth2Client } from "google-auth-library";
import { TokenTypeEnum } from "../../common/enum/security.enum.js";
import { preAuthMiddleware } from "../../common/middleware/authentication.middleware.js";
import { EmailService } from "../../common/service/email.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";

@Module({
  imports: [],
  exports: [],
  controllers: [AuthController],
  providers: [AuthService, EmailService, OAuth2Client],
})
export class AuthModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(preAuthMiddleware(TokenTypeEnum.ACCESS)).forRoutes(
      {
        method: RequestMethod.POST,
        path: "auth/enable-two-step-verification",
      },
      {
        method: RequestMethod.POST,
        path: "auth/confirm-two-step-verification",
      },
      {
        method: RequestMethod.POST,
        path: "auth/rotate-token",
      },
    );

    consumer.apply(preAuthMiddleware(TokenTypeEnum.REFRESH)).forRoutes({
      method: RequestMethod.POST,
      path: "auth/logout",
    });
  }
}
