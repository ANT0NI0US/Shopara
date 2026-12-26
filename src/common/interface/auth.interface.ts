import { Request } from "express";
import { HUser } from "../../model/user.model.js";
import { TokenPayloadType } from "../types/jwtPayload.types.js";

export interface IAuth {
  user: HUser;
  payload: TokenPayloadType;
}

export interface IAuthRequest extends Request {
  user: HUser;
  payload: TokenPayloadType;
}
