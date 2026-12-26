import { UnauthorizedException } from "@nestjs/common";
import { t } from "@nestjs/i18n";
import { NextFunction, Request, Response } from "express";
import { TokenTypeEnum } from "../enum/security.enum.js";

export const preAuthMiddleware = (
  tokenType: TokenTypeEnum = TokenTypeEnum.ACCESS,
) => {
  return (
    req: Request & { tokenType: TokenTypeEnum },
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { authorization } = req.headers;

      if (!authorization) {
        next(new UnauthorizedException(t("auth.errors.missingAuthorization")));
      } else {
        req.tokenType = tokenType;
        next();
      }
    } catch (error) {
      next(new UnauthorizedException(t("auth.errors.missingAuthorization")));
    }
  };
};
