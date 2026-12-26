import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  mixin,
  NestInterceptor,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { multerUpload } from "../utils/multer/multer.js";

export const MulterInterceptor = ({
  validation = [],
}: {
  validation?: string[];
}) => {
  @Injectable()
  class Multer implements NestInterceptor {
    async intercept(
      context: ExecutionContext,
      next: CallHandler,
    ): Promise<Observable<any>> {
      try {
        await multerUpload({
          req: context.switchToHttp().getRequest(),
          validation,
        });
      } catch (error: any) {
        throw new BadRequestException(error.message);
      }
      return next.handle().pipe();
    }
  }

  return mixin(Multer);
};
