import { HUser } from "../../model/user.model.js";
import { TokenPayloadType } from "../types/jwtPayload.types.js";

export interface IAuth {
  user: HUser;
  payload: TokenPayloadType;
}
