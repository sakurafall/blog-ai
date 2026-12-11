import { Inject, Injectable } from "@nestjs/common";
import type { Database } from "@blog-ai/database";
import { DATABASE } from "../../database/database.module.js";
import type { UserCredentials, UsersRepository } from "./users.repository.js";

@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  // 只读取认证所需字段；邮箱匹配方式与现有 NextAuth 保持一致。
  async findByEmail(email: string): Promise<UserCredentials | null> {
    return this.database.orm.public.User.where({ email })
      .select("id", "email", "name", "role", "passwordHash")
      .first();
  }
}
