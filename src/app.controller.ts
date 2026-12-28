import { BadRequestException, Controller, Get, Req, Res } from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { type Request, type Response } from "express";
import { pipeline } from "node:stream";
import { promisify } from "node:util";
import { AppService } from "./app.service.js";
import { CloudService } from "./common/module/cloud/cloud.service.js";

const s3WriteResponse = promisify(pipeline);
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  @Get("uploads/pre-signed/*path")
  async getPresignedFile(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<any> {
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

    return res.json({
      message: this._i18n.t("upload.success.fileLinkCreated"),
      url,
    });
  }

  @Get("uploads/*path")
  async getFile(@Req() req: Request, @Res() res: Response): Promise<any> {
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

    // dyh b2ol any ayan kan al origin aly hyb3t al request m3nde4 ay mo4kla m3ah
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    if (download == "true") {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`,
      );
    }

    res.setHeader("Content-Type", ContentType || "application/octet-stream");
    return await s3WriteResponse(Body as NodeJS.ReadableStream, res);
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
