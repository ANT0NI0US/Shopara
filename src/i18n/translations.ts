import type app from "./en/app.json";
import type auth from "./en/auth.json";
import type brand from "./en/brand.json";
import type cart from "./en/cart.json";
import type category from "./en/category.json";
import type coupon from "./en/coupon.json";
import type email from "./en/email.json";
import type product from "./en/product.json";
import type upload from "./en/upload.json";
import type user from "./en/user.json";
import type validation from "./en/validation.json";

export interface Translations {
  app: typeof app;
  auth: typeof auth;
  brand: typeof brand;
  cart: typeof cart;
  category: typeof category;
  coupon: typeof coupon;
  email: typeof email;
  product: typeof product;
  upload: typeof upload;
  user: typeof user;
  validation: typeof validation;
}

declare module "@nestjs/i18n" {
  interface I18nTypes {
    translations: Translations;
  }
}
