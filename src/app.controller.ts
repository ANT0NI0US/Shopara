import { BadRequestException, Controller, Get, Req, Res } from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { type Request, type Response } from "express";
import { pipeline } from "node:stream";
import { promisify } from "node:util";
import { AppService } from "./app.service.js";
import { CloudService } from "./common/module/cloud/cloud.service.js";
import { IResponse } from "./common/interface/response.interface.js";

const s3WriteResponse = promisify(pipeline);
@Controller()
export class AppController {
  constructor(
    private readonly _appService: AppService,
    private readonly _cloudService: CloudService,
    private readonly _i18n: I18nService,
  ) {}

  @Get("uploads/pre-signed/*path")
  async getPresignedFile(@Req() req: Request): Promise<IResponse<string>> {
    const url = await this._appService.getPresignedFile({ req });
    return {
      message: this._i18n.t("upload.success.fileLinkCreated"),
      data: url,
    };
  }

  @Get("uploads/*path")
  async getFile(@Req() req: Request, @Res() res: Response): Promise<any> {
    const { Body, ContentType, download, filename } =
      await this._appService.getFile({ req });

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
    return this._appService.getHello();
  }
}
