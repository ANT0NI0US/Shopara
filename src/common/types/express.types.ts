import { HUser } from "../../model/user.model.js";
import { TokenPayloadType } from "./jwtPayload.types.js";

declare module "express-serve-static-core" {
  interface Request {
    user: HUser;
    payload: TokenPayloadType;
  }
}
