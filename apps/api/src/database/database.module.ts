import {
  DynamicModule,
  Global,
  Inject,
  Injectable,
  Module,
  OnApplicationShutdown,
} from "@nestjs/common";
import { createDatabase, type Database } from "@blog-ai/database";

// token 将数据库实例与具体工厂解耦，测试可以注入离线替身。
export const DATABASE = Symbol("DATABASE");
export type DatabaseFactory = () => Database;

@Injectable()
class DatabaseLifecycle implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async onApplicationShutdown(): Promise<void> {
    // close 是终结操作，只在应用关闭时释放客户端拥有的连接池。
    await this.database.close();
  }
}

// 全局导出同一个客户端，功能模块无需重复注册连接池。
@Global()
@Module({})
export class DatabaseModule {
  static register(
    factory: DatabaseFactory = () => createDatabase(process.env.DATABASE_URL),
  ): DynamicModule {
    return {
      module: DatabaseModule,
      // 工厂由 Nest 初始化一次；Prisma 直到实际查询才建立数据库连接。
      providers: [
        { provide: DATABASE, useFactory: factory },
        DatabaseLifecycle,
      ],
      exports: [DATABASE],
    };
  }
}
