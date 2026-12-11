import postgres from "@prisma/orm-postgres/runtime";
import type { Contract } from "./contract.d.ts";

/** 创建独立客户端；调用方负责在进程关闭时释放它。 */
export declare function createDatabase(
  url?: string,
): ReturnType<typeof postgres<Contract>>;
export type Database = ReturnType<typeof createDatabase>;
