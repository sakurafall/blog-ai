import 'dotenv/config';
import { createDatabase } from './runtime.js';

// 保留 Web 和根目录脚本原有的 dotenv 加载与单例语义。
export const db = createDatabase(process.env.DATABASE_URL);
