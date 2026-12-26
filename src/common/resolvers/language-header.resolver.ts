import { LocaleResolver, type LocaleResolverInput } from "@nestjs/i18n";
import { LanguageEnum } from "../enum/language.enum.js";
import { localeByLanguage } from "../utils/language.js";

export class LanguageHeaderResolver extends LocaleResolver {
  override readonly varyHeaders = ["accept-language"];

  resolve({ headers }: LocaleResolverInput): string | undefined {
    const value = headers["accept-language"];
    if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return;

    return localeByLanguage[Number(value) as LanguageEnum];
  }
}
