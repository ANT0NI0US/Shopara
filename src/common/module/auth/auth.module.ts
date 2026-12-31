import { Global, Module } from "@nestjs/common";
import { UserModel } from "../../../model/user.model.js";
import { UserRepository } from "../../repository/user.repository.js";
import { CacheModule } from "../cache/cache.module.js";
import { SecurityModule } from "../security/security.module.js";
import { TokenModule } from "../token/token.module.js";

/*
SharedAuthModule (@Global)
├── imports:  CacheModule ──► فيه REDIS_CLIENT + CacheService
│             SecurityModule ──► فيه SecurityService
│             TokenModule ──► فيه TokenService (+ JwtService جواه)
│
└── exports:  CacheModule, SecurityModule, UserRepository, TokenModule
                    │
                    ▼  (عشان @Global، الكل ياخد من غير import)
        AuthService, EmailService, UserService, AuthenticationGuard
*/

@Global()
@Module({
  imports: [UserModel, CacheModule, SecurityModule, TokenModule], // inject the UserModel to be used in the UserRepository when i use UserRepository → @InjectModel(User.name).
  exports: [UserRepository, CacheModule, SecurityModule, TokenModule],
  providers: [UserRepository],
})
export class SharedAuthModule {}
