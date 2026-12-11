import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { loadConfig } from "./config/config.js";
import { AllExceptionsFilter } from "./common/http/exception.filter.js";

async function bootstrap() {
  let config: ReturnType<typeof loadConfig>;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    Logger.error(
      error instanceof Error ? error.message : "Invalid configuration",
      "Bootstrap",
    );
    throw error;
  }
  const app = await NestFactory.create(AppModule);
  // 收到进程终止信号时触发数据库关闭钩子。
  app.enableShutdownHooks();
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(config.port);
}

void bootstrap().catch(() => {
  // Configuration errors are reported without echoing environment values.
  console.error("API startup failed; check configuration and startup logs.");
  process.exitCode = 1;
});
