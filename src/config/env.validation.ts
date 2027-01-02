import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const requiredString = z.string().trim().min(1, "is required");

const positiveInt = (defaultValue: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(defaultValue),
  );

const tokenSecret = z.string().min(32, "must be at least 32 characters");

export const envSchema = z.object({
  // General
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(["development", "production"]).default("development"),
  ),
  PORT: positiveInt(4000),
  APPLICATION_NAME: requiredString,
  WEBSITE_URL: requiredString,

  // DATABASE
  DB_URL_ATLAS: requiredString,
  DB_REDIS_URI: requiredString,

  // security (Hashing , Encryption)
  ENC_KEY: z
    .string()
    .refine((key) => Buffer.byteLength(key) === 32, "must be exactly 32 bytes"),
  IV_LENGTH: positiveInt(16).refine((n) => n === 16, "must be 16"),

  // ACCESS TOKEN (USER , ADMIN)
  ACCESS_ADMIN_TOKEN_SIGNATURE: tokenSecret,
  ACCESS_USER_TOKEN_SIGNATURE: tokenSecret,
  ACCESS_TOKEN_EXPIRES_IN: positiveInt(1800),

  // REFRESH TOKEN (USER , ADMIN)
  REFRESH_ADMIN_TOKEN_SIGNATURE: tokenSecret,
  REFRESH_USER_TOKEN_SIGNATURE: tokenSecret,
  REFRESH_TOKEN_EXPIRES_IN: positiveInt(31536000),

  // GOOGLE ACCOUNT
  WEB_CLIENT_IDS: z
    .string()
    .default("")
    .transform((ids) =>
      ids
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),

  // SEND EMAIL
  APP_EMAIL: z.email(),
  APP_PASSWORD: requiredString,
  FACEBOOK: requiredString,
  TWITTER: requiredString,
  INSTAGRAM: requiredString,

  // OTP
  OTP_EXPIRES_TIME: positiveInt(120),
  BLOCK_OTP_TIME: positiveInt(300),
  MAX_OTP_TRIALS: positiveInt(3),
  MAX_OTP_ATTEMPTS: positiveInt(5),

  // LOGIN
  MAX_INCORRECT_PASSWORD_ATTEMPTS: positiveInt(5),

  // CACHING
  USER_PROFILE_CACHE_TTL: positiveInt(86400),

  // AWS
  AWS_REGION: requiredString,
  AWS_ACCESS_KEY_ID: requiredString,
  AWS_ACCESS_SECRET_KEY: requiredString,
  AWS_BUCKET_NAME: requiredString,
  AWS_EXPIRES_IN: positiveInt(360),

  // Notifications
  FIREBASE_SERVICE_ACCOUNT: requiredString,

  MAX_PRODUCT_GALLERY_IMAGES: positiveInt(5),
  MAX_PERCENT_DISCOUNT: positiveInt(100),
});

export type Env = z.infer<typeof envSchema>;
