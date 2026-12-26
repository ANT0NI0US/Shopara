import { SetMetadata } from '@nestjs/common';
import { TokenTypeEnum } from '../enum/security.enum.js';

export const tokenTypeName = 'TokenType';
export const Token = function (value: TokenTypeEnum = TokenTypeEnum.ACCESS) {
  return SetMetadata(tokenTypeName, value);
};
