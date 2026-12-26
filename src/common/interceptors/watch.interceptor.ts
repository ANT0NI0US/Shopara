import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  RequestTimeoutException,
} from "@nestjs/common";
import {
  catchError,
  Observable,
  tap,
  throwError,
  timeout,
  TimeoutError,
} from "rxjs";

@Injectable()
export class WatchInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const now = Date.now();

    return next.handle().pipe(
      timeout(5000),
      catchError((err) =>
        throwError(() =>
          err instanceof TimeoutError ? new RequestTimeoutException() : err,
        ),
      ),
      tap(() => {
        console.log(`Execution time: ${Date.now() - now}ms`);
      }),
    );
  }
}
