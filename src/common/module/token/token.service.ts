import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { I18nService } from "@nestjs/i18n";
import { JwtService } from "@nestjs/jwt";
import { InjectModel } from "@nestjs/mongoose";
import { type Secret, type SignOptions } from "jsonwebtoken";
import { Model } from "mongoose";
import { randomUUID } from "node:crypto";
import { Env } from "../../../config/env.validation.js";
import { HUser, User } from "../../../model/user.model.js";
import { TokenTypeEnum } from "../../enum/security.enum.js";
import { DeleteStatusEnum } from "../../enum/status.enum.js";
import { ProviderEnum, RoleEnum } from "../../enum/user.enum.js";
import { IAuth } from "../../interface/auth.interface.js";
import { CacheService } from "../cache/cache.service.js";
import { SecurityService } from "../security/security.service.js";
import { UserRepository } from "../../repository/user.repository.js";
import { TokenPayloadType } from "../../types/jwtPayload.types.js";
import { IdType } from "../../types/system.types.js";
import { toObjectId } from "../../utils/objectId.js";

type signatureType = {
  accessSignature: string;
  refreshSignature: string;
};

@Injectable()
export class TokenService {
  private readonly _ACCESS_USER_TOKEN_SIGNATURE!: string;
  private readonly _REFRESH_USER_TOKEN_SIGNATURE!: string;
  private readonly _ACCESS_TOKEN_EXPIRES_IN!: number;
  private readonly _ACCESS_ADMIN_TOKEN_SIGNATURE!: string;
  private readonly _REFRESH_ADMIN_TOKEN_SIGNATURE!: string;
  private readonly _REFRESH_TOKEN_EXPIRES_IN!: number;
  private readonly _USER_PROFILE_CACHE_TTL!: number;
  constructor(
    @InjectModel(User.name)
    private readonly _userModel: Model<User>,
    private readonly _userRepository: UserRepository,
    private readonly _cacheService: CacheService,
    private readonly _configService: ConfigService<Env, true>,
    private readonly _securityService: SecurityService,
    private readonly _jwtService: JwtService,
    private readonly _i18n: I18nService,
  ) {
    this._ACCESS_USER_TOKEN_SIGNATURE = this._configService.get(
      "ACCESS_USER_TOKEN_SIGNATURE",
      { infer: true },
    );
    this._REFRESH_USER_TOKEN_SIGNATURE = this._configService.get(
      "REFRESH_USER_TOKEN_SIGNATURE",
      { infer: true },
    );
    this._ACCESS_TOKEN_EXPIRES_IN = this._configService.get(
      "ACCESS_TOKEN_EXPIRES_IN",
      { infer: true },
    );
    this._ACCESS_ADMIN_TOKEN_SIGNATURE = this._configService.get(
      "ACCESS_ADMIN_TOKEN_SIGNATURE",
      { infer: true },
    );
    this._REFRESH_ADMIN_TOKEN_SIGNATURE = this._configService.get(
      "REFRESH_ADMIN_TOKEN_SIGNATURE",
      { infer: true },
    );
    this._REFRESH_TOKEN_EXPIRES_IN = this._configService.get(
      "REFRESH_TOKEN_EXPIRES_IN",
      { infer: true },
    );
    this._USER_PROFILE_CACHE_TTL = this._configService.get(
      "USER_PROFILE_CACHE_TTL",
      { infer: true },
    );
  }

  // USER PROFILE THAT IS STORED IN REDIS
  userBaseProfile({ userId }: { userId: IdType }): string {
    return `User::${userId.toString()}::Profile`;
  }

  // BASE REVOKE TOKEN WE USE IT WHEN WE WANNA TO DELETE ALL LOGIN DEVICES + IN userRevokeToken
  userBaseRevokeToken({ userId }: { userId: IdType }): string {
    return `User::${userId.toString()}::Revoke_Token`;
  }

  // USER REVOKE TOKEN THAT IS STORED IN REDIS
  userRevokeToken({ userId, jti }: { userId: IdType; jti: string }): string {
    return `${this.userBaseRevokeToken({ userId })}::${jti}`;
  }

  // CREATE NEW TOKEN EVEN IF IT'S AN ACCESS OR REFRESH TOKEN
  async createToken({
    payload = {},
    secret = this._ACCESS_USER_TOKEN_SIGNATURE,
    options = {},
  }: {
    payload: string | Buffer | object;
    secret: Secret;
    options: SignOptions;
  }): Promise<string> {
    return await this._jwtService.signAsync(payload as TokenPayloadType, {
      secret,
      ...options,
    });
  }

  // VERIFY THE TOKEN EVEN IF IT'S AN ACCESS OR REFRESH TOKEN
  async verifyToken({
    token = "",
    secret = this._ACCESS_USER_TOKEN_SIGNATURE,
  }: {
    token: string;
    secret: Secret;
  }): Promise<TokenPayloadType> {
    try {
      return (await this._jwtService.verifyAsync(token, {
        secret,
      })) as TokenPayloadType;
    } catch (error: any) {
      // jwt.verify throws its own errors (no cause.status), so they reached the error handler as 500
      // expired token → the frontend should call rotate-token
      if (error.name === "TokenExpiredError") {
        throw new UnauthorizedException(
          this._i18n.t("auth.errors.tokenExpired"),
        );
      }
      // wrong signature (forged token / access token sent to rotate-token) or a broken token
      throw new UnauthorizedException(this._i18n.t("auth.errors.invalidToken"));
    }
  }

  // GET THE ACCESS AND REFRESH TOKEN SIGNATURE DEPENDS ON THE USER ROLE (USER - ADMIN)
  async getTokenSignatures({
    role = RoleEnum.USER,
  }: {
    role?: RoleEnum;
  }): Promise<signatureType> {
    let signatures: signatureType;
    switch (role) {
      case RoleEnum.ADMIN:
        signatures = {
          accessSignature: this._ACCESS_ADMIN_TOKEN_SIGNATURE,
          refreshSignature: this._REFRESH_ADMIN_TOKEN_SIGNATURE,
        };
        break;

      default:
        signatures = {
          accessSignature: this._ACCESS_USER_TOKEN_SIGNATURE,
          refreshSignature: this._REFRESH_USER_TOKEN_SIGNATURE,
        };
        break;
    }
    return signatures;
  }

  // GET THE ACCESS OR REFRESH TOKEN DEPENDS ON Role AND tokenType
  async getSignature({
    tokenType = TokenTypeEnum.ACCESS,
    role = RoleEnum.USER,
  }: {
    tokenType: TokenTypeEnum;
    role?: RoleEnum;
  }): Promise<string> {
    const { accessSignature, refreshSignature } = await this.getTokenSignatures(
      {
        role,
      },
    );
    return tokenType == TokenTypeEnum.ACCESS
      ? accessSignature
      : refreshSignature;
  }

  async decodeToken({
    authorization = "",
    tokenType = TokenTypeEnum.ACCESS,
  }: {
    authorization?: string;
    tokenType?: TokenTypeEnum;
  } = {}): Promise<IAuth> {
    // decode is using to get the data from the token without knowing the signature
    const decoded = this._jwtService.decode(authorization) as TokenPayloadType;

    if (!decoded?.aud?.length) {
      throw new BadRequestException(
        this._i18n.t("auth.errors.invalidTokenPayload"),
      );
    }

    const secret = await this.getSignature({
      tokenType,
      role: Number(decoded.aud[0]) as RoleEnum,
    });
    const payload = await this.verifyToken({ token: authorization, secret });

    if (!payload?.sub) {
      throw new BadRequestException(
        this._i18n.t("auth.errors.invalidTokenPayload"),
      );
    }

    // get an unauthorized exception when the revoked token is already services.exist
    if (
      await this._cacheService.exist({
        key: this.userRevokeToken({ userId: payload.sub, jti: payload.jti }),
      })
    ) {
      throw new UnauthorizedException(this._i18n.t("auth.errors.tokenRevoked"));
    }

    // check if the user profile is already cached in redis
    const cachedUser = await this._cacheService.get({
      key: this.userBaseProfile({ userId: payload.sub }),
    });

    // the cached value from Redis is a plain object (JSON-parsed), not a real
    // Mongoose document, so .save() and similar methods would be missing.
    // hydrate() rebuilds a real document from it without hitting the database.
    const user = cachedUser
      ? this._userModel.hydrate(cachedUser)
      : await this._userRepository.findOne({
          filter: {
            _id: toObjectId({ id: payload.sub }),
            paranoid: false,
          },
        });

    // deleted user → his token is useless
    if (!user) {
      throw new UnauthorizedException(this._i18n.t("auth.errors.invalidToken"));
    }

    // archived user → same message as login / basic auth
    if (user.status == DeleteStatusEnum.ARCHIVE) {
      throw new ForbiddenException(this._i18n.t("auth.errors.accountArchived"));
    }

    // cache the user profile in redis for 1 day.
    if (!cachedUser) {
      await this._cacheService.set({
        key: this.userBaseProfile({ userId: payload.sub }),
        value: user,
        ttl: this._USER_PROFILE_CACHE_TTL,
      });
    }

    /*
    - change credentials time contains the time that user is used to logout from all devices so we throw new unauthorized exception
    - use new Date(...) instead of .getTime() directly: when "user" comes from the Redis cache (services.get),
    - changeCredentialsTime is a plain ISO string (JSON-parsed), not a Date instance, so it has no .getTime() method.
    - new Date(...) correctly handles both a Date object (fresh from DB) and a string (from the cache).
    */
    const changeCredentialsTime = user.changeCredentialsTime
      ? new Date(user.changeCredentialsTime).getTime()
      : 0;

    if (Math.floor(changeCredentialsTime / 1000) > payload.iat) {
      throw new UnauthorizedException(this._i18n.t("auth.errors.tokenRevoked"));
    }

    return { user, payload };
  }

  // CREATE ACCESS AND REFRESH TOKEN
  async createLoginCredentials({
    user,
    options = {},
  }: {
    user: HUser;
    options?: SignOptions;
  }): Promise<{ access_token: string; refresh_token: string }> {
    const { accessSignature, refreshSignature } = await this.getTokenSignatures(
      {
        role: user.role,
      },
    );
    // this id we will use it in revoked token
    const jwtid = randomUUID();

    const access_token = await this.createToken({
      payload: { sub: user.id },
      secret: accessSignature,
      options: {
        ...options,
        audience: [String(user.role)],
        expiresIn: this._ACCESS_TOKEN_EXPIRES_IN,
        jwtid,
      },
    });

    const refresh_token = await this.createToken({
      payload: { sub: user.id },
      secret: refreshSignature,
      options: {
        ...options,
        audience: [String(user.role)],
        expiresIn: this._REFRESH_TOKEN_EXPIRES_IN,
        jwtid,
      },
    });

    return { access_token, refresh_token };
  }

  /*
  CREATE REVOKED TOKEN USING payload
  1- consumedTime: THE TIME THAT FINISHED FROM THE TOKEN IS ALREADY CREATED
  2- refreshExpiresIn: WE GET THE REFRESH EXPIRES IN CAUSE WE PREVENT HIM TO USE IT IN A ROTATE TOKEN
  3- ttl: THE TIME THAT IS REMAINING.
  */
  async createRevokeToken({ payload }: { payload: TokenPayloadType }) {
    // const consumedTime = Math.ceil(Date.now() / 1000 - payload.iat);
    const refreshExpiresIn = payload.iat + this._REFRESH_TOKEN_EXPIRES_IN;
    // const ttl = refreshExpiresIn - consumedTime;
    const ttl = refreshExpiresIn - Math.floor(Date.now() / 1000);
    await this._cacheService.set({
      key: this.userRevokeToken({ userId: payload.sub, jti: payload.jti }),
      value: payload.jti,
      ttl,
    });
    await this._cacheService.del({
      key: this.userBaseProfile({ userId: payload.sub }),
    }); // delete the user profile from redis cache
  }

  async basicAuth({ email, password }: { email: string; password: string }) {
    // Get the account that has the same email and signup with system and the confirmationEmail is true.
    const account = await this._userRepository.findOne({
      filter: {
        email,
        provider: ProviderEnum.SYSTEM,
        confirmEmail: { $exists: true },
        paranoid: false,
      },
      projection: "+password",
    });

    // If there is no account invalid credentials.
    if (!account) {
      throw new ForbiddenException(
        this._i18n.t("auth.errors.invalidCredentials"),
      );
    }

    // Compare between the password that user enter and the actual user password.
    const match = await this._securityService.compare({
      plainText: password,
      cipherText: account.password as string,
    });

    if (!match) {
      throw new ForbiddenException(
        this._i18n.t("auth.errors.invalidCredentials"),
      );
    }

    if (account.status == DeleteStatusEnum.ARCHIVE) {
      throw new ForbiddenException(this._i18n.t("auth.errors.accountArchived"));
    }

    return account;
  }
}
