import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { WatchInterceptor } from "./common/interceptors/watch.interceptor.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useSecurityHeaders();
  app.useGlobalInterceptors(new WatchInterceptor());
  const port = process.env.PORT ?? 3000;
  await app.listen(port, () => {
    console.log(`Server is running on https://localhost:${port}`);
  });
}
await bootstrap();
