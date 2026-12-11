import postgres from "@prisma/orm-postgres/runtime";
import contractJson from "./contract.json" with { type: "json" };

// Prisma Contract API 延迟创建连接池；构造客户端不会连接数据库。
export function createDatabase(url) {
  return postgres({ contractJson, url });
}
