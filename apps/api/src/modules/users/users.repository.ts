// 仓储契约只暴露认证所需字段，隔离数据库实现。
export const USERS_REPOSITORY = Symbol("USERS_REPOSITORY");

export interface UserCredentials {
  id: number;
  email: string;
  name: string | null;
  role: string;
  passwordHash: string;
}

export interface UsersRepository {
  findByEmail(email: string): Promise<UserCredentials | null>;
}
