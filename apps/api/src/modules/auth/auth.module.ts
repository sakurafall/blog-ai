import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { AuthService } from "./auth.service.js";
import { AuthGuard } from "./auth.guard.js";
import { JWT_SECRET, JwtService, loadJwtSecret } from "./jwt.service.js";

// 认证服务依赖仓储契约，不直接访问数据库。
@Module({
  imports: [UsersModule],
  providers: [
    AuthService,
    JwtService,
    AuthGuard,
    {
      provide: JWT_SECRET,
      useFactory: () => loadJwtSecret(process.env),
    },
  ],
  exports: [AuthService, JwtService, AuthGuard],
})
export class AuthModule {}
