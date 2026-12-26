import {
  Body,
  Controller,
  Delete,
  Get,
  ParseFilePipe,
  Patch,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { FileInterceptor, FilesInterceptor } from "@nestjs/platform-express";
import { User } from "../../common/decorator/user.decorator.js";
import { LanguageEnum } from "../../common/enum/language.enum.js";
import { AuthenticationGuard } from "../../common/guards/authentication/authentication.guard.js";
import { MulterInterceptor } from "../../common/interceptors/multer.interceptor.js";
import { IResponse } from "../../common/interface/response.interface.js";
import { IUser } from "../../common/interface/user.interface.js";
import { type FileType } from "../../common/types/multer.types.js";
import {
  createUploader,
  fileValidation,
} from "../../common/utils/multer/multer.js";
import { type HUser } from "../../model/user.model.js";
import * as dto from "./dto/user.dto.js";
import { UserService } from "./user.service.js";

@UseGuards(AuthenticationGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
  }),
)
@Controller("user")
export class UserController {
  constructor(
    private readonly _userService: UserService,
    private readonly _i18n: I18nService,
  ) {}

  @Get("profile")
  async profile(@User() user: HUser): Promise<IResponse<IUser>> {
    const userData = await this._userService.profile({ user });
    return {
      message: this._i18n.t("user.success.profileRetrieved"),
      data: userData,
    };
  }

  @Patch("update-language")
  async updatePreferredLanguage(
    @User() user: HUser,
    @Body() body: dto.UpdatePreferredLanguageDto,
  ): Promise<IResponse<LanguageEnum>> {
    const language = await this._userService.updatePreferredLanguage({
      user,
      body,
    });
    return {
      message: this._i18n.t("user.success.languageUpdated"),
      data: language,
    };
  }

  @Patch("update")
  async updateUser(
    @User() user: HUser,
    @Body() body: dto.UpdateDto,
  ): Promise<IResponse<IUser>> {
    const updatedUser = await this._userService.updateUser({
      user,
      updatedData: body,
    });
    return {
      message: this._i18n.t("user.success.profileUpdated"),
      data: updatedUser,
    };
  }

  @UseInterceptors(
    FileInterceptor("attachment", createUploader()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Patch("profile-image")
  async profileImage(
    @User() user: HUser,
    @UploadedFile(ParseFilePipe) file: FileType,
  ): Promise<IResponse<string>> {
    const image = await this._userService.profileImage({
      user,
      file,
    });
    return {
      message: this._i18n.t("user.success.profileImageUpdated"),
      data: image,
    };
  }

  @Delete("profile-image")
  async deleteProfileImage(@User() user: HUser): Promise<IResponse> {
    await this._userService.deleteProfileImage({
      user,
    });
    return { message: this._i18n.t("user.success.profileImageDeleted") };
  }
}
