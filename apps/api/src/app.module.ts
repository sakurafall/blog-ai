import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { HealthModule } from "./modules/health/health.module.js";

// 根模块只负责组合基础设施和功能模块。
@Module({ 
  imports: [
    DatabaseModule.register(), 
    HealthModule, 
    AuthModule
  ] 
})

export class AppModule {}
