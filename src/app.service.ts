import { BadRequestException, Injectable } from "@nestjs/common";
import { GetObjectCommandOutput } from "@aws-sdk/client-s3";
import { CloudService } from "./common/module/cloud/cloud.service.js";
import { I18nService } from "@nestjs/i18n";
import { Request } from "express";

@Injectable()
export class AppService {
  constructor(
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  getHello(): string {
    return this._i18n.t("app.welcome");
  }

  async getPresignedFile({ req }: { req: Request }): Promise<string> {
    if (!req.params?.path) {
      throw new BadRequestException(
        this._i18n.t("upload.errors.missingFilePath"),
      );
    }
    const assetPath = req.params.path as string[];

    const Key: string = assetPath.join("/");
    // filename like "totos.png"
    const { download = "false", filename = assetPath.pop() } = req.query as {
      download?: "true" | "false";
      filename?: string;
    };
    const url = await this._cloudService.createFetchPreSignedAssetLink({
      Key,
      download,
      filename,
    });

    return url;
  }

  async getFile({ req }: { req: Request }): Promise<{
    Body: GetObjectCommandOutput["Body"];
    ContentType: string | undefined;
    download?: "true" | "false";
    filename?: string;
  }> {
    if (!req.params?.path) {
      throw new BadRequestException(
        this._i18n.t("upload.errors.missingFilePath"),
      );
    }

    const assetPath = req.params.path as string[];

    const Key: string = assetPath.join("/");
    // filename like "totos.png"
    const { download = "false", filename = assetPath.pop() } = req.query as {
      download?: "true" | "false";
      filename?: string;
    };
    const { Body, ContentType } = await this._cloudService.getAsset({ Key });

    if (!Body) {
      throw new BadRequestException(this._i18n.t("upload.errors.fetchFailed"));
    }

    return { Body, ContentType, download, filename };
  }
}
