import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { LanguageEnum } from "../../common/enum/language.enum.js";
import { IUser } from "../../common/interface/user.interface.js";
import { SecurityService } from "../../common/module/security/security.service.js";
import { UserRepository } from "../../common/repository/user.repository.js";
import { hasUpdateData } from "../../common/utils/update.js";
import { CacheService } from "../../common/module/cache/cache.service.js";
import { CloudService } from "../../common/module/cloud/cloud.service.js";
import { TokenService } from "../../common/module/token/token.service.js";
import { FileType } from "../../common/types/multer.types.js";
import { HUser } from "../../model/user.model.js";
import type * as dto from "./user.dto.js";

@Injectable()
export class UserService {
  constructor(
    private readonly _securityService: SecurityService,
    private readonly _userRepository: UserRepository,
    private readonly _cacheService: CacheService,
    private readonly _tokenService: TokenService,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  async profile({ user }: { user: HUser }): Promise<IUser> {
    const userData: IUser = user.toJSON();
    if (userData.phone) {
      userData.phone = await this._securityService.decrypt(userData.phone);
    }

    return userData;
  }

  async updateUser({
    user,
    updatedData,
  }: {
    user: HUser;
    updatedData: dto.UpdateDto;
  }): Promise<IUser> {
    if (!hasUpdateData(updatedData)) {
      throw new BadRequestException(this._i18n.t("validation.emptyUpdate"));
    }

    if (updatedData.phone) {
      updatedData.phone = await this._securityService.encrypt(
        updatedData.phone,
      );
    }
    const updatedUser = await this._userRepository.findByIdAndUpdate({
      id: user._id,
      update: updatedData,
    });

    if (!updatedUser) {
      throw new NotFoundException(this._i18n.t("user.errors.userNotFound"));
    }

    await this._cacheService.del({
      key: this._tokenService.userBaseProfile({ userId: user._id }),
    });

    if (updatedUser.phone) {
      updatedUser.phone = await this._securityService.decrypt(
        updatedUser.phone,
      );
    }

    return updatedUser.toJSON();
  }

  async updatePreferredLanguage({
    user,
    body,
  }: {
    user: HUser;
    body: dto.UpdatePreferredLanguageDto;
  }): Promise<LanguageEnum> {
    const { preferredLanguage } = body;

    if (user.preferredLanguage == preferredLanguage) {
      throw new ConflictException(
        this._i18n.t("user.errors.languageAlreadySet"),
      );
    }

    await this._userRepository.findByIdAndUpdate({
      id: user._id,
      update: { preferredLanguage },
    });

    await this._cacheService.del({
      key: this._tokenService.userBaseProfile({ userId: user._id }),
    });

    return preferredLanguage;
  }

  // * using s3 bucket
  async deleteProfileImage({ user }: { user: HUser }) {
    const profileImageUrl = user.image;

    await this._userRepository.findByIdAndUpdate({
      id: user._id,
      update: {
        $unset: { image: 1 },
      },
    });

    await this._cacheService.del({
      key: this._tokenService.userBaseProfile({ userId: user._id }),
    });

    if (profileImageUrl) {
      await this._cloudService.deleteAsset({ Key: profileImageUrl });
    }

    return;
  }

  // * using s3 bucket
  async profileImage({
    user,
    file,
  }: {
    user: HUser;
    file: FileType;
  }): Promise<string> {
    return await this._cloudService.replaceAsset({
      file: file,
      path: `User/${user._id.toString()}/profile`,
      oldKey: user.image,
      onUploaded: async (newKey) => {
        await this._userRepository.findByIdAndUpdate({
          id: user._id,
          update: { image: newKey },
        });

        await this._cacheService.del({
          key: this._tokenService.userBaseProfile({ userId: user._id }),
        });
      },
    });
  }
}
