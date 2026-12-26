import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient } from "redis";
import { CacheService } from "./cache.service.js";

@Module({
  providers: [
    {
      provide: "REDIS_CLIENT",
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const client = createClient({
          url: configService.get<string>("DB_REDIS_URI") as string,
        });
        // without this listener a dropped connection crashes the whole process
        client.on("error", (error) => {
          console.error(`Redis error: ${error.message}`);
        });

        await client.connect();
        console.log("REDIS CONNECTED");

        return client;
      },
    },
    CacheService,
  ],
  exports: [CacheService],
})
export class CacheModule {}
