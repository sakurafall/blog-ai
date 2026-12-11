import { Module } from "@nestjs/common";
import { PrismaUsersRepository } from "./prisma-users.repository.js";
import { USERS_REPOSITORY } from "./users.repository.js";

// 通过契约导出仓储，调用方不依赖 Prisma 实现。
@Module({
  providers: [{ provide: USERS_REPOSITORY, useClass: PrismaUsersRepository }],
  exports: [USERS_REPOSITORY],
})
export class UsersModule {}
