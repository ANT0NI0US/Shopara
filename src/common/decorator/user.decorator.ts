import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { HUser } from "../../model/user.model.js";
import { CTXEnum } from "../enum/context.enum.js";
import { TokenPayloadType } from "../types/jwtPayload.types.js";

export const User = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const ctxType: CTXEnum = ctx.getType();

    let user!: HUser;
    switch (ctxType) {
      case CTXEnum.HTTP:
        user = ctx.switchToHttp().getRequest().user;
        break;

      default:
        break;
    }

    return user;
  },
);

export const Payload = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const ctxType: CTXEnum = ctx.getType();

    let payload!: TokenPayloadType;
    switch (ctxType) {
      case CTXEnum.HTTP:
        payload = ctx.switchToHttp().getRequest().payload;
        break;

      default:
        break;
    }

    return payload;
  },
);
