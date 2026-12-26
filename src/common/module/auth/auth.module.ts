import { Global, Module } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { UserModel } from "../../../model/user.model.js";
import { UserRepository } from "../../repository/user.repository.js";
import { TokenService } from "../../service/token.service.js";
import { CacheModule } from "../cache/cache.module.js";
import { SecurityModule } from "../security/security.module.js";

/*
SharedAuthModule (@Global)
├── imports:  CacheModule ──► فيه REDIS_CLIENT + CacheService
│             SecurityModule ──► فيه SecurityService
│
└── exports:  CacheModule, SecurityModule, UserRepository, TokenService, JwtService
                    │
                    ▼  (عشان @Global، الكل ياخد من غير import)
        AuthService, EmailService, UserService, TokenService

*/

@Global()
@Module({
  imports: [UserModel, CacheModule, SecurityModule], // inject the UserModel to be used in the UserRepository when i use UserRepository → @InjectModel(User.name).
  exports: [
    UserRepository,
    CacheModule,
    SecurityModule,
    TokenService,
    JwtService,
  ],
  providers: [UserRepository, TokenService, JwtService],
})
export class SharedAuthModule {}
