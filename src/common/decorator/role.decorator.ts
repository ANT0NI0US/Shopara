import { SetMetadata } from "@nestjs/common";
import { RoleEnum } from "../enum/user.enum.js";

export const roleTypeName = "Roles";
export const Role = function (value: RoleEnum = RoleEnum.USER) {
  return SetMetadata(roleTypeName, value);
};
