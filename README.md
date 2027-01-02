# Shopora

Shopora is the backend for an e-commerce store, built with NestJS 12, MongoDB and Redis. It covers user accounts and sign-in, a catalog of brands, categories and products, a shopping cart and discount coupons. Images are stored on AWS S3, and every response comes back in English or Arabic.

> Work in progress. Accounts, the catalog, the cart and coupons are done. Orders and payments are next.

## Contents

- [Tech stack](#tech-stack)
- [Features](#features)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API](#api)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Scripts](#scripts)

## Tech stack

| Area | Tools |
|---|---|
| Framework | NestJS 12 (ESM), TypeScript 6 |
| Database | MongoDB with Mongoose 9 |
| Cache and sessions | Redis |
| Validation | class-validator and class-transformer; Zod for environment variables |
| Auth | JWT access and refresh tokens, Google sign-in (`google-auth-library`), argon2 |
| Files | AWS S3 (`@aws-sdk/client-s3`, `lib-storage`, presigned URLs), Multer |
| Email | Nodemailer |
| Translations | `@nestjs/i18n` (English and Arabic) |
| Tooling | Vitest, oxlint, Prettier |

## Features

### Accounts and security
- Sign up with email and password, or with a Google account.
- Email confirmation with OTP codes. Resends are limited, and repeated wrong codes block the account for a while.
- Login with optional two-step verification by email code.
- Forgot password flow: request a code, verify it, then reset.
- Separate access and refresh tokens, with different signing keys for users and admins.
- Token rotation, plus logout from the current device or from all devices. Revoked tokens are tracked in Redis by `jti`.
- Too many wrong passwords lock the login for a while.
- Passwords are hashed with argon2. Sensitive values can be encrypted with AES.
- Role-based access: `@Auth(RoleEnum.ADMIN)` puts the authentication and authorization guards on a route.

### User profile
- Get and update the profile, cached in Redis.
- Upload and delete the profile image on S3.
- Set a preferred language, used for responses and emails.

### Catalog (brands, categories, products)
- Full CRUD for admins, plus public read endpoints.
- Soft delete: `freeze` archives a document and `restore` brings it back. Archived documents disappear from public endpoints. `hard-delete` only works on archived documents and also removes their files from S3.
- Every archive and restore is recorded: `deletedAt` and `deletedBy` on freeze, `restoredAt` and `restoredBy` on restore. Restoring clears `deletedAt` and `deletedBy`.
- Admin views list active, archived or all documents.
- An update with no fields and no file returns 400 before any database query.
- Pagination and search on every list. The search matches the name and the slug, case-insensitive.
- Slugs are generated from `name` on create and on every kind of update.
- Brands have one image each. Hard-deleting a brand also removes it from every category.
- Categories link to many brands. Update adds or removes brands in a single aggregation pipeline (`brandsId` and `removeBrandsId`), and responses populate the brands.
- Products:
  - A main image, plus a gallery of up to 5 images.
  - The brand must belong to the chosen category.
  - The sale price can't be lower than the original price.
  - The final price is calculated from the discount.
  - Update runs as one aggregation pipeline. It can add or remove gallery images, remove the main image, and add or remove `notifyUsers`.
  - The category and brand pair is only checked again when one of them changes.
  - Uploaded files are cleaned up if an update fails. Replaced or removed images are deleted from S3 in a single request.
  - The final price never goes below 1.
  - `notifyUsers` appears in admin responses only, so public responses never show user emails or phone numbers.

### Cart
- Each user has one cart, enforced by a unique index on `userId`.
- Adding a product that is already in the cart changes its quantity. A negative `quantity` lowers it, down to a minimum of 1.
- Every add checks the product exists and has enough stock. A missing product returns 404; a shortage returns 400 with the available stock in the message.
- Products are removed with `remove-items`, and `DELETE /cart` clears the whole cart.
- The cart response populates each product without `notifyUsers`. Archived products come back as `productId: null`.

### Coupons (admin only)
- A coupon is either a percentage (`type: 0`, up to 100) or a fixed amount (`type: 1`).
- `startDate` must be in the future and `endDate` must come after it.
- `maxGlobalUses` caps how many times the coupon can be used in total, and `maxUsesPerUser` caps it per account (1 by default). The per-account limit can't be higher than the total.
- `usedBy` records every use as `{ userId, orderId, time }`. An update can't lower `maxGlobalUses` below the number of uses already recorded.
- Updates check the final values, so sending only `endDate` is still compared with the saved `startDate`.
- Coupons have an image and the same soft delete, slug and search as the catalog.

### Localization
- Every success message, error message and validation message comes in English and Arabic.
- The language is chosen from the `accept-language` header (`0` = Arabic, `1` = English), then the user's saved preference, then standard `accept-language` values (`ar`, `en`). Default: English.

## Getting started

### Requirements
- Node.js 24 or newer
- A MongoDB database (local or Atlas)
- A Redis server
- An AWS S3 bucket
- An email account for sending OTPs (for example, a Gmail app password)

### Setup

```bash
git clone https://github.com/ANT0NI0US/Shopara.git
cd Shopara
npm install

# create the env file for your environment and fill in the values
cp .env.example .env.development

npm run start:dev
```

The app reads `.env.<NODE_ENV>` and uses `.env.development` when `NODE_ENV` is not set. Zod checks every variable at startup, so a missing or invalid value stops the app with a clear error.

The server listens on `PORT` (3000 by default).

## Environment variables

See [`.env.example`](.env.example) for the full list. The groups:

| Group | Variables |
|---|---|
| App | `NODE_ENV`, `PORT`, `APPLICATION_NAME`, `WEBSITE_URL` |
| Database | `DB_URL_ATLAS`, `DB_REDIS_URI` |
| Encryption | `ENC_KEY`, `IV_LENGTH` |
| JWT | `ACCESS_ADMIN_TOKEN_SIGNATURE`, `ACCESS_USER_TOKEN_SIGNATURE`, `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_ADMIN_TOKEN_SIGNATURE`, `REFRESH_USER_TOKEN_SIGNATURE`, `REFRESH_TOKEN_EXPIRES_IN` |
| Google sign-in | `WEB_CLIENT_IDS` |
| Email and OTP | `APP_EMAIL`, `APP_PASSWORD`, `OTP_EXPIRES_TIME`, `BLOCK_OTP_TIME`, `MAX_OTP_TRIALS`, `MAX_OTP_ATTEMPTS` |
| Social links in emails | `FACEBOOK`, `TWITTER`, `INSTAGRAM` |
| Login | `MAX_INCORRECT_PASSWORD_ATTEMPTS` |
| Cache | `USER_PROFILE_CACHE_TTL` |
| AWS S3 | `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_ACCESS_SECRET_KEY`, `AWS_BUCKET_NAME`, `AWS_EXPIRES_IN` |
| Notifications | `FIREBASE_SERVICE_ACCOUNT` |

Never commit real `.env.*` files. `.gitignore` already excludes them.

## API

Every response has the same shape:

```json
{
  "message": "Products retrieved successfully",
  "data": { }
}
```

Protected routes need `Authorization: Bearer <access token>`. 🔒 means signed-in users only, 👑 means admins only.

### Auth: `/auth`

| Method | Route | |
|---|---|---|
| POST | `/signup` | Sign up with email and password |
| POST | `/signup-with-gmail` | Sign up or log in with Google |
| PATCH | `/confirm-email` | Confirm the email with an OTP |
| PATCH | `/resend-confirm-email` | Send a new confirmation OTP |
| POST | `/login` | Log in |
| PATCH | `/login-confirmation` | Finish login when two-step verification is on |
| POST | `/enable-two-step-verification` 🔒 | Start enabling 2FA |
| PATCH | `/confirm-two-step-verification` 🔒 | Confirm 2FA with the OTP |
| POST | `/request-forgot-password-code` | Send a reset code |
| POST | `/verify-forgot-password-code` | Check the reset code |
| PATCH | `/reset-password` | Set a new password |
| POST | `/rotate-token` 🔒 | Get new tokens with the refresh token |
| POST | `/logout` 🔒 | Log out of this device or all devices |

### User: `/user` 🔒

| Method | Route | |
|---|---|---|
| GET | `/profile` | Current user's profile |
| PATCH | `/update` | Update profile data |
| PATCH | `/update-language` | Change the preferred language |
| PATCH | `/profile-image` | Upload a profile image (`attachment`) |
| DELETE | `/profile-image` | Remove the profile image |

### Brands, categories and products

The three resources share the same routes. Replace `:resource` with `brand`, `category` or `product`, and `:id` with `brandId`, `categoryId` or `productId`.

| Method | Route | |
|---|---|---|
| POST | `/:resource` 👑 | Create (multipart/form-data) |
| GET | `/:resource` | Public list: `?page=&limit=&search=` |
| GET | `/:resource/:id` | Public details |
| GET | `/:resource/admin` 👑 | Admin list: adds `?deleted=` (`true` archived, `false` active, empty for both) |
| GET | `/:resource/admin/:id` 👑 | Admin details, archived documents included |
| PATCH | `/:resource/:id` 👑 | Update |
| PATCH | `/:resource/:id/freeze` 👑 | Archive |
| PATCH | `/:resource/:id/restore` 👑 | Restore an archived document |
| DELETE | `/:resource/:id/hard-delete` 👑 | Permanently delete an archived document and its files |

Pagination: `page` starts at 1, and `limit` is between 5 and 100 (10 by default). List responses include `docs`, `docsCount`, `totalPages`, `currentPage`, `limit`, `hasNextPage` and `hasPreviousPage`.

#### Upload fields
- Brand and category: `attachment`, one image. Required on create, optional on update.
- Product: `attachment` (main image, optional) and `gallery` (up to 5 images).
- Allowed types: `jpg`, `jpeg`, `png`. Maximum size: 5 MB per file.

#### Product body

| Field | Create | Update | Notes |
|---|---|---|---|
| `name` | required | optional | 2 to 50 characters |
| `description` | required | optional | 10 to 250 characters |
| `originalPrice` | required | optional | ≥ 0 |
| `salePrice` | required | optional | ≥ `originalPrice` |
| `discountPercent` | optional | optional | 0 to 100 (0 by default) |
| `stock` | optional | optional | ≥ 0 (0 by default) |
| `categoryId`, `brandId` | required | optional | The brand must belong to the category |
| `removeGallery` | | optional | S3 keys to remove from the gallery |
| `removeImage` | | optional | `true` removes the main image |
| `notifyUsers`, `removeNotifyUsers` | | optional | User ids |

#### Coupon body

| Field | Create | Update | Notes |
|---|---|---|---|
| `name` | required | optional | 2 to 50 characters, unique |
| `type` | required | optional | `0` percent, `1` fixed |
| `discount` | required | optional | ≥ 1, and ≤ 100 for percent coupons |
| `startDate` | required | optional | Must be in the future |
| `endDate` | required | optional | Must be after `startDate` |
| `maxGlobalUses` | required | optional | Whole number ≥ 1 |
| `maxUsesPerUser` | optional | optional | Whole number ≥ 1, at most `maxGlobalUses` (1 by default) |

#### Category body
- `name` (required on create)
- `brandsId` (brand ids to link)
- `removeBrandsId` (update only)

### Coupons: `/coupon` 👑

| Method | Route | |
|---|---|---|
| POST | `/` | Create (multipart/form-data, `attachment` image required) |
| GET | `/admin` | List: `?page=&limit=&search=&deleted=` |
| GET | `/admin/:couponId` | Details, archived coupons included |
| PATCH | `/:couponId` | Update (image optional) |
| PATCH | `/:couponId/freeze` | Archive |
| PATCH | `/:couponId/restore` | Restore an archived coupon |
| DELETE | `/:couponId/hard-delete` | Permanently delete an archived coupon and its image |

### Cart: `/cart` 🔒

| Method | Route | |
|---|---|---|
| POST | `/` | Add a product or change its quantity: `{ "productId", "quantity" }` |
| GET | `/` | Get the cart with its products |
| PATCH | `/remove-items` | Remove products: `{ "productIds": [] }` |
| DELETE | `/` | Clear the cart |

`quantity` is a whole number. Positive values add to the current quantity and negative values subtract from it. `productIds` needs at least one id; a single id sent as a string is also accepted.

## How it works

### Soft delete and slugs as Mongoose plugins
Every catalog model registers two plugins from `src/common/plugins`:

- `softDeletePlugin` adds `deletedAt`, `deletedBy`, `restoredAt` and `restoredBy` to the schema. A document is archived when `deletedAt` is set, so the plugin adds `deletedAt: null` to every read and update and archived documents stay hidden.
  - A filter with `paranoid: false` skips this, which the admin endpoints use.
  - An update that sets `deletedAt` (freeze) only matches active documents, and one that sets `restoredAt` (restore) only matches archived ones.
  - Deletes only match archived documents, unless the filter has `force: true`.
- `slugPlugin` builds `slug` from `name`, on create and on every update, aggregation pipeline updates included. It runs in `pre("validate")` because `slug` is required and Mongoose validates before `pre("save")` runs.

### Shared building blocks
- `DatabaseRepository<T>` (`src/common/repository/base.repository.ts`) is the base class for every repository: create, find, update, delete and paginate.
- `PaginationQueryDto` and `AdminPaginationQueryDto` are the query DTOs that every list endpoint extends.
- `searchFilter()` and `adminDeletedFilter()` (`src/common/utils/query.ts`) build the search and archived filters.
- `hasUpdateData()` (`src/common/utils/update.ts`) rejects empty updates early.
- Validation decorators (`src/common/validation.ts`) such as `IsIdField`, `IsIdArrayField`, `IsPage`, `IsLimit`, `ToUniqueArray` and `ToBoolean`, plus `IsGTE` for comparing two fields.
- `CloudService` handles S3 uploads, presigned URLs and folder deletes.
- `CacheService` wraps Redis.
- `SecurityService` handles hashing and encryption.
- `TokenService` signs, verifies and revokes JWTs.
- `EmailService` sends OTP and notification emails with Nodemailer.

### Pipeline updates
Category and product updates are aggregation pipelines, so one query can add to an array and remove from it at the same time (`$setUnion` with `$setDifference`). Pipelines skip Mongoose casting, so ids are converted to `ObjectId` before the query. A missing array is replaced with `[]`.

## Project structure

```
src/
├── main.ts                  # bootstrap: CORS, security headers, global interceptor
├── app.module.ts            # config, i18n, MongoDB, feature modules
├── config/
│   └── env.validation.ts    # Zod schema for environment variables
├── common/
│   ├── constants/           # pagination limits
│   ├── decorator/           # @Auth, @User, @IsGTE, ...
│   ├── dto/                 # shared pagination DTOs
│   ├── enum/
│   ├── guards/              # authentication and authorization
│   ├── interceptors/
│   ├── interface/
│   ├── module/              # auth, cache (Redis), cloud (S3), email, security, token
│   ├── plugins/             # softDeletePlugin, slugPlugin
│   ├── repository/          # base repository + one per model
│   ├── resolvers/           # language resolvers for i18n
│   ├── utils/               # multer, slug, query helpers, ObjectId
│   └── validation.ts        # reusable validation decorators
├── i18n/
│   ├── en/                  # auth, brand, cart, category, coupon, product, user, email, upload, validation
│   └── ar/
├── model/                   # Mongoose schemas: user, brand, category, product, cart, coupon
└── modules/
    ├── auth/
    ├── user/
    ├── brand/
    ├── category/
    ├── product/
    ├── cart/
    └── coupon/
```

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Start in watch mode with `NODE_ENV=development` |
| `npm run start:prod` | Run the build with `NODE_ENV=production` |
| `npm run build` | Compile to `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm run format` | Format with Prettier |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests |

## Roadmap

- [x] Auth: email and Google sign-up, OTP, 2FA, token rotation, logout
- [x] User profile and profile image
- [x] Brands
- [x] Categories
- [x] Products
- [x] Cart
- [x] Coupons
- [ ] Orders and payments
- [ ] Push notifications for `notifyUsers`
