import { BadRequestException } from "@nestjs/common";
import { t } from "@nestjs/i18n";
import type { Request } from "express";
import { fileTypeFromBuffer } from "file-type";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { StorageApproachEnum } from "../../interface/multer.enum.js";
import { FileType } from "../../types/multer.types.js";

export const fileValidation = {
  image: ["image/jpg", "image/jpeg", "image/png"],
  files: ["application/json", "application/pdf"],
};

export const createUploader = ({
  maxFileSize = 5,
  storageApproach = StorageApproachEnum.MEMORY,
}: {
  maxFileSize?: number;
  storageApproach?: StorageApproachEnum;
} = {}) => {
  const storage =
    storageApproach == StorageApproachEnum.MEMORY
      ? multer.memoryStorage()
      : multer.diskStorage({
          destination: function (req, file, cb) {
            cb(null, tmpdir());
          },

          filename: function (req, file, cb) {
            cb(null, randomUUID() + "__" + file.originalname);
          },
        });

  return {
    storage,
    limits: { fileSize: maxFileSize * 1024 * 1024 },
  };
};

export const multerUpload = async ({
  req,
  validation = [],
}: {
  req: Request;
  validation?: readonly string[];
}) => {
  if (req.file) {
    await processFile({ validation, file: req.file });
  } else if (Array.isArray(req.files)) {
    await processArrayFiles({ validation, files: req.files });
  } else if (
    req.files &&
    typeof req.files == "object" &&
    Object.keys(req.files).length > 0
  ) {
    await processFields({ validation, fields: req.files });
  }
};

export const processFile = async ({
  validation,
  file,
}: {
  validation: readonly string[];
  file: FileType;
}) => {
  if (file.path) {
    file.buffer = await readFile(file.path);
  }
  const result = await fileTypeFromBuffer(file.buffer);

  if (!result || !validation.includes(result.mime)) {
    if (file.path) {
      await unlink(file.path);
    }
    throw new BadRequestException(t("upload.errors.invalidFileType"));
  }

  if (file.path) {
    await unlink(file.path);
  }

  return file;
};

export const processArrayFiles = async ({
  validation,
  files,
}: {
  validation: readonly string[];
  files: FileType[];
}) => {
  const uploadedFiles = [];
  for (const file of files) {
    uploadedFiles.push(await processFile({ validation, file }));
  }
  return uploadedFiles;
};

export const processFields = async ({
  validation,
  fields,
}: {
  validation: readonly string[];
  fields: Record<string, FileType[]>;
}) => {
  const assets = [];
  for (const field of Object.keys(fields)) {
    const uploadedFiles = await processArrayFiles({
      validation,
      files: fields[field] as FileType[],
    });
    assets.push({ key: field, uploadedFiles });
  }
  return assets;
};
