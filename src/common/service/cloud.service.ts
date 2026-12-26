import {
  type CompleteMultipartUploadCommandOutput,
  DeleteObjectCommand,
  type DeleteObjectCommandOutput,
  DeleteObjectsCommand,
  type DeleteObjectsCommandOutput,
  GetObjectCommand,
  type GetObjectCommandOutput,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  ObjectCannedACL,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { type Progress, Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { I18nService } from "@nestjs/i18n";
import { randomUUID } from "node:crypto";
import { Env } from "../../config/env.validation.js";
import { FileType } from "../types/multer.types.js";

@Injectable()
export class CloudService {
  private readonly _AWS_REGION!: string;
  private readonly _AWS_ACCESS_KEY_ID!: string;
  private readonly _AWS_ACCESS_SECRET_KEY!: string;
  private readonly _APPLICATION_NAME!: string;
  private readonly _AWS_BUCKET_NAME!: string;
  private readonly _AWS_EXPIRES_IN!: number;

  constructor(
    private readonly _configService: ConfigService<Env, true>,
    private readonly _client: S3Client,
    private readonly _i18n: I18nService,
  ) {
    this._AWS_REGION = this._configService.get("AWS_REGION", { infer: true });
    this._AWS_ACCESS_KEY_ID = this._configService.get("AWS_ACCESS_KEY_ID", {
      infer: true,
    });
    this._AWS_ACCESS_SECRET_KEY = this._configService.get(
      "AWS_ACCESS_SECRET_KEY",
      { infer: true },
    );
    this._APPLICATION_NAME = this._configService.get("APPLICATION_NAME", {
      infer: true,
    });
    this._AWS_BUCKET_NAME = this._configService.get("AWS_BUCKET_NAME", {
      infer: true,
    });
    this._AWS_EXPIRES_IN = this._configService.get("AWS_EXPIRES_IN", {
      infer: true,
    });
    this._client = new S3Client({
      region: this._AWS_REGION,
      credentials: {
        accessKeyId: this._AWS_ACCESS_KEY_ID,
        secretAccessKey: this._AWS_ACCESS_SECRET_KEY,
      },
    });
  }

  private generateKey({
    path = "General",
    file,
  }: {
    path: string;
    file: FileType;
  }) {
    return `${this._APPLICATION_NAME}/${path}/${randomUUID()}_${file.originalname}`;
  }

  async createUploadPreSignedAssetLink({
    path = "General",
    Bucket = this._AWS_BUCKET_NAME,
    Originalname,
    ContentType,
    expiresIn = this._AWS_EXPIRES_IN,
    ACL = ObjectCannedACL.private,
  }: {
    path?: string;
    Bucket?: string;
    Originalname: string;
    ContentType: string;
    expiresIn?: number;
    ACL?: ObjectCannedACL;
  }): Promise<{ Key: string; url: string }> {
    const Key = `${this._APPLICATION_NAME}/${path}/${randomUUID()}_${Originalname}`;

    const command = new PutObjectCommand({
      Bucket,
      Key,
      ContentType,
      ACL,
    });

    if (!command.input.Key) {
      throw new BadRequestException(this._i18n.t("upload.errors.uploadFailed"));
    }

    await this._client.send(command);

    const url = await getSignedUrl(this._client, command, { expiresIn });
    return { url, Key: command.input.Key };
  }

  async createFetchPreSignedAssetLink({
    Bucket = this._AWS_BUCKET_NAME,
    expiresIn = this._AWS_EXPIRES_IN,
    Key,
    download = "false",
    filename,
  }: {
    Bucket?: string;
    expiresIn?: number;
    Key: string;
    download?: "true" | "false";
    filename?: string | undefined;
  }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket,
      Key,
      ResponseContentDisposition:
        download === "true"
          ? `attachment; filename="${filename || Key.split("/").pop()}"`
          : undefined,
    });

    const url = await getSignedUrl(this._client, command, { expiresIn });

    return url;
  }

  // upload small files to 5G only.
  async uploadAsset({
    path = "General",
    file,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
  }: {
    path?: string;
    file: FileType;
    Bucket?: string;
    ACL?: ObjectCannedACL;
  }): Promise<string> {
    const command = new PutObjectCommand({
      Bucket,
      Key: this.generateKey({ path, file }),
      ACL,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    if (!command.input.Key) {
      throw new BadRequestException(this._i18n.t("upload.errors.uploadFailed"));
    }

    await this._client.send(command);

    return command.input.Key;
  }

  /*
 * upload huge files to 5T.
 - dh bydyk msa7a 5 tera byte w dh kbeer tb3n gdn w by2sm al t7myl dh 3la trials kdh kol ma trial y5ls byro7 lly b3do w lw fyh 7aga bazt fyh t2dr t3yd aly baz bs m4 al file kolo akeed hwa a2l 7aga fyh by default 5 megabyte min size bta3o 5 megabyte a2l mn kdh hydyna error
*/
  async uploadLargeAsset({
    path = "General",
    file,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    partSize = 5,
    queueSize = 4,
    leavePartsOnError = false,
  }: {
    path?: string;
    file: FileType;
    Bucket?: string;
    ACL?: ObjectCannedACL;
    partSize?: number;
    queueSize?: number;
    leavePartsOnError?: boolean;
  }): Promise<CompleteMultipartUploadCommandOutput> {
    const uploadFile = new Upload({
      client: this._client,
      params: {
        Bucket,
        Key: this.generateKey({ path, file }),
        ACL,
        Body: file.buffer,
        ContentType: file.mimetype,
      },
      partSize: partSize * 1024 * 1024,
      queueSize,
      leavePartsOnError,
    });

    uploadFile.on("httpUploadProgress", (progress: Progress) => {
      console.log(progress);
      console.log(
        `Upload file is ${((progress.loaded as number) / (progress.total as number)) * 100}  % `,
      );
    });

    return await uploadFile.done();
  }

  async uploadAssets({
    path = "General",
    files,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
  }: {
    path?: string;
    files: FileType[];
    Bucket?: string;
    ACL?: ObjectCannedACL;
  }): Promise<string[]> {
    let urls: string[] = [];

    urls = await Promise.all(
      files.map((file) =>
        this.uploadAsset({
          path,
          file,
          Bucket,
          ACL,
        }),
      ),
    );

    return urls;
  }

  async uploadLargeAssets({
    path = "General",
    files,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    partSize = 5,
    queueSize = 4,
    leavePartsOnError = false,
  }: {
    path?: string;
    files: FileType[];
    Bucket?: string;
    ACL?: ObjectCannedACL;
    partSize?: number;
    queueSize?: number;
    leavePartsOnError?: boolean;
  }): Promise<string[]> {
    let urls: string[] = [];

    let assets = await Promise.all(
      files.map((file) =>
        this.uploadLargeAsset({
          path,
          file,
          Bucket,
          ACL,
          partSize,
          queueSize,
          leavePartsOnError,
        }),
      ),
    );

    urls = assets.map((asset) => asset.Key as string);

    return urls;
  }

  async getAsset({
    Key,
    Bucket = this._AWS_BUCKET_NAME,
  }: {
    Key: string;
    Bucket?: string;
  }): Promise<GetObjectCommandOutput> {
    const command = new GetObjectCommand({
      Bucket,
      Key,
    });

    return await this._client.send(command);
  }

  async deleteAsset({
    Key,
    Bucket = this._AWS_BUCKET_NAME,
  }: {
    Key?: string;
    Bucket?: string;
  }): Promise<DeleteObjectCommandOutput> {
    const command = new DeleteObjectCommand({
      Bucket,
      Key,
    });

    return await this._client.send(command);
  }

  async deleteAssets({
    Keys,
    Bucket = this._AWS_BUCKET_NAME,
  }: {
    Keys: string[];
    Bucket?: string;
  }): Promise<DeleteObjectsCommandOutput> {
    const command = new DeleteObjectsCommand({
      Bucket,
      Delete: {
        Objects: Keys?.map((key) => {
          return {
            Key: key,
          };
        }),
      },
    });

    return await this._client.send(command);
  }

  async uploadAssetWithSize({
    path = "General",
    file,
    isLarge = false,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    partSize = 5,
    queueSize = 4,
    leavePartsOnError = false,
  }: {
    path?: string;
    file: FileType;
    isLarge?: boolean;
    Bucket?: string;
    ACL?: ObjectCannedACL;
    partSize?: number;
    queueSize?: number;
    leavePartsOnError?: boolean;
  }): Promise<string> {
    if (isLarge) {
      const { Key } = await this.uploadLargeAsset({
        path,
        file,
        ACL,
        Bucket,
        leavePartsOnError,
        partSize,
        queueSize,
      });
      return Key as string;
    }
    return await this.uploadAsset({ path, file, ACL, Bucket });
  }

  async uploadAssetsWithSize({
    path = "General",
    files,
    isLarge = false,
    Bucket = this._AWS_BUCKET_NAME,
    ACL = ObjectCannedACL.private,
    partSize = 5,
    queueSize = 4,
    leavePartsOnError = false,
  }: {
    path?: string;
    files: FileType[];
    isLarge?: boolean;
    Bucket?: string;
    ACL?: ObjectCannedACL;
    partSize?: number;
    queueSize?: number;
    leavePartsOnError?: boolean;
  }): Promise<string[]> {
    return isLarge
      ? await this.uploadLargeAssets({
          path,
          files,
          ACL,
          Bucket,
          partSize,
          queueSize,
          leavePartsOnError,
        })
      : await this.uploadAssets({ path, files, ACL, Bucket });
  }

  async replaceAsset({
    path = "General",
    file,
    oldKey,
    isLarge = false,
    onUploaded,
  }: {
    path?: string;
    file: FileType;
    oldKey?: string | undefined;
    isLarge?: boolean;
    onUploaded: (newKey: string) => Promise<void>;
  }): Promise<string> {
    const newKey = await this.uploadAssetWithSize({ path, file, isLarge });

    await onUploaded(newKey);

    if (oldKey) {
      await this.deleteAsset({ Key: oldKey });
    }

    return newKey;
  }

  async replaceAssets({
    path = "General",
    files,
    oldKeys = [],
    isLarge = false,
    onUploaded,
  }: {
    path?: string;
    files: FileType[];
    oldKeys?: string[] | undefined;
    isLarge?: boolean;
    onUploaded: (newKeys: string[]) => Promise<void>;
  }): Promise<string[]> {
    const newKeys = await this.uploadAssetsWithSize({ path, files, isLarge });

    await onUploaded(newKeys);

    if (oldKeys.length) {
      await this.deleteAssets({ Keys: oldKeys });
    }

    return newKeys;
  }

  async listFileDir({
    prefix,
    Bucket = this._AWS_BUCKET_NAME,
  }: {
    prefix: string;
    Bucket?: string;
  }): Promise<ListObjectsV2CommandOutput> {
    const command = new ListObjectsV2Command({
      Bucket,
      Prefix: `${this._APPLICATION_NAME}/${prefix}`,
    });

    return await this._client.send(command);
  }

  async deleteFileDir({
    prefix,
    Bucket = this._AWS_BUCKET_NAME,
  }: {
    prefix: string;
    Bucket?: string;
  }): Promise<DeleteObjectsCommandOutput | void> {
    const { Contents } = await this.listFileDir({ prefix, Bucket });

    if (!Contents?.length) {
      return;
    }
    const Keys = Contents.map((ele) => ele.Key) as string[];

    if (Keys && Keys.length) {
      await this.deleteAssets({ Keys, Bucket });
    }
  }
}
