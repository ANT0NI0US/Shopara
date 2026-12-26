import { LanguageEnum } from "../enum/language.enum.js";

export const localeByLanguage: Record<LanguageEnum, string> = {
  [LanguageEnum.AR]: "ar",
  [LanguageEnum.EN]: "en",
};

export const languageByLocale = (locale: string): LanguageEnum =>
  locale === "ar" ? LanguageEnum.AR : LanguageEnum.EN;
