import { applyDecorators, SetMetadata, UseGuards } from "@nestjs/common";
import { TokenTypeEnum } from "../enum/security.enum.js";
import { RoleEnum } from "../enum/user.enum.js";
import { AuthenticationGuard } from "../guards/authentication/authentication.guard.js";
import { AuthorizationGuard } from "../guards/authorization/authorization.guard.js";
import { roleTypeName } from "./role.decorator.js";
import { tokenTypeName } from "./tokeType.decorator.js";

export const Auth = (role: RoleEnum, tokenType?: TokenTypeEnum) => {
  return applyDecorators(
    SetMetadata(tokenTypeName, tokenType),
    SetMetadata(roleTypeName, role),
    UseGuards(AuthenticationGuard),
    UseGuards(AuthorizationGuard),
  );
};
