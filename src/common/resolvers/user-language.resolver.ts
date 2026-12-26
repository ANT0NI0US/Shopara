import { LocaleResolver, type LocaleResolverInput } from "@nestjs/i18n";
import { CTXEnum } from "../enum/context.enum.js";
import type { IUser } from "../interface/user.interface.js";
import { localeByLanguage } from "../utils/language.js";

export class UserLanguageResolver extends LocaleResolver {
  override readonly afterGuards = true;

  resolve({ executionContext }: LocaleResolverInput): string | undefined {
    if (executionContext?.getType() !== CTXEnum.HTTP) return;

    const user = executionContext
      .switchToHttp()
      .getRequest<{ user?: IUser }>().user;
    if (user?.preferredLanguage === undefined) return;

    return localeByLanguage[user.preferredLanguage];
  }
}
