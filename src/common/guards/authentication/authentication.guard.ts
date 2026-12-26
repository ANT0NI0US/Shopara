import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { I18nService } from "@nestjs/i18n";
import { tokenTypeName } from "../../decorator/tokeType.decorator.js";
import { AuthEnum } from "../../enum/auth.enum.js";
import { CTXEnum } from "../../enum/context.enum.js";
import { TokenTypeEnum } from "../../enum/security.enum.js";
import { IAuthRequest } from "../../interface/auth.interface.js";
import { TokenService } from "../../service/token.service.js";

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly _tokenService: TokenService,
    private readonly _reflector: Reflector,
    private readonly _i18n: I18nService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const ctxTypeValue: CTXEnum = context.getType();
      const tokenType =
        this._reflector.getAllAndOverride<TokenTypeEnum>(tokenTypeName, [
          context.getHandler(),
          context.getClass(),
        ]) ?? TokenTypeEnum.ACCESS;

      let req!: IAuthRequest;
      let authorization!: string;

      switch (ctxTypeValue) {
        case CTXEnum.HTTP:
          req = context.switchToHttp().getRequest();
          authorization = req.headers.authorization as string;
          break;

        default:
          break;
      }

      if (!authorization) {
        throw new UnauthorizedException(
          this._i18n.t("auth.errors.missingAuthorization"),
        );
      }

      const [key, credential] = authorization.split(" ") || [];

      if (!key || !credential) {
        throw new UnauthorizedException(
          this._i18n.t("auth.errors.malformedAuthorization"),
        );
      }

      switch (key) {
        case AuthEnum.BEARER: {
          const { user, payload } = await this._tokenService.decodeToken({
            authorization: credential,
            tokenType,
          });

          req.user = user;
          req.payload = payload;
          break;
        }

        case AuthEnum.BASIC: {
          const decoded = Buffer.from(credential, "base64").toString();
          // split on the first ":" only, the password itself may contain ":"
          const separator = decoded.indexOf(":");
          if (separator == -1) {
            throw new UnauthorizedException(
              this._i18n.t("auth.errors.invalidCredentials"),
            );
          }

          req.user = await this._tokenService.basicAuth({
            email: decoded.slice(0, separator),
            password: decoded.slice(separator + 1),
          });
          break;
        }

        default:
          throw new UnauthorizedException(
            this._i18n.t("auth.errors.invalidCredentials"),
          );
      }

      return true;
    } catch (error: any) {
      throw new UnauthorizedException(error.message);
    }
  }
}
