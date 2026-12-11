import { Inject, Injectable } from "@nestjs/common";
import bcrypt from "bcryptjs";
import { AppError, ErrorCode } from "../../common/errors.js";
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from "../users/users.repository.js";

// 不存在的账号也执行 bcrypt，减少通过响应时间区分账号的机会。
const DUMMY_HASH =
  "$2b$10$lXIddXrqVV7BnuNb5cefmObunA8W0s2S39F9DyVpxGCgRCLHun.zW";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "USER";
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async validateCredentials(
    email: string,
    password: string,
  ): Promise<AuthenticatedUser> {
    const user = await this.users.findByEmail(email);
    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !matches) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid email or password");
    }

    // 显式构造白名单，避免新增数据库字段意外泄漏。
    return {
      id: String(user.id),
      email: user.email,
      name: user.name,
      role: user.role === "ADMIN" ? "ADMIN" : "USER",
    };
  }
}
