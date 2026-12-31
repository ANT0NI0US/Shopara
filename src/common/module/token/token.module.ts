import { Module } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { CacheModule } from "../cache/cache.module.js";
import { SecurityModule } from "../security/security.module.js";
import { TokenService } from "./token.service.js";

@Module({
  imports: [CacheModule, SecurityModule],
  providers: [TokenService, JwtService],
  exports: [TokenService],
})
export class TokenModule {}
