import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { HUser } from "../../../model/user.model.js";
import { roleTypeName } from "../../decorator/role.decorator.js";
import { CTXEnum } from "../../enum/context.enum.js";
import { RoleEnum } from "../../enum/user.enum.js";

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly _reflector: Reflector) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const ctxTypeValue: CTXEnum = context.getType();
      const accessRole =
        this._reflector.getAllAndOverride<RoleEnum>(roleTypeName, [
          context.getHandler(),
          context.getClass(),
        ]) ?? RoleEnum.USER;

      let user!: HUser;

      switch (ctxTypeValue) {
        case CTXEnum.HTTP:
          user = context.switchToHttp().getRequest().user;
          break;

        default:
          break;
      }

      return user?.role < accessRole;
    } catch (error: any) {
      return false;
    }
  }
}
