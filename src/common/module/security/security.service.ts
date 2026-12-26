import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import crypto from 'node:crypto';
import type { Env } from '../../../config/env.validation.js';

@Injectable()
export class SecurityService {
  private _ENC_KEY!: string;
  private _IV_LENGTH!: number;

  constructor(private readonly _configService: ConfigService<Env, true>) {
    this._ENC_KEY = this._configService.get('ENC_KEY', { infer: true });
    this._IV_LENGTH = this._configService.get('IV_LENGTH', { infer: true });
  }

  async encrypt(plainText: string): Promise<string> {
    const iv = crypto.randomBytes(this._IV_LENGTH);
    const cipherIv = crypto.createCipheriv('aes-256-cbc', this._ENC_KEY, iv);
    let cipherText = cipherIv.update(plainText, 'utf-8', 'hex');
    cipherText += cipherIv.final('hex');
    return `${iv.toString('hex')}:${cipherText}`;
  }

  async decrypt(cipherText: string): Promise<string> {
    const [iv, encryptedText] = cipherText.split(':') as [
      string | Buffer,
      string,
    ];

    const binaryLikeIv = Buffer.from(iv as string, 'hex');
    const decipherIv = crypto.createDecipheriv(
      'aes-256-cbc',
      this._ENC_KEY,
      binaryLikeIv,
    );

    let plainText = decipherIv.update(encryptedText, 'hex', 'utf8');
    plainText += decipherIv.final('utf-8');

    return plainText;
  }

  async hash({ plainText }: { plainText: string }): Promise<string> {
    if (typeof plainText !== 'string') {
      plainText = String(plainText);
    }
    const cipherText = await argon2.hash(plainText);

    return cipherText;
  }

  async compare({
    plainText,
    cipherText,
  }: {
    plainText: string;
    cipherText: string;
  }): Promise<boolean> {
    return await argon2.verify(cipherText, plainText);
  }
}
