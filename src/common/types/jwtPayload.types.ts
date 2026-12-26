import type { JwtPayload } from "jsonwebtoken";
import { IdType } from "./system.types.js";

export type TokenPayloadType = JwtPayload & {
  sub: IdType;
  aud: string[];
  jti: string;
  iat: number;
};
