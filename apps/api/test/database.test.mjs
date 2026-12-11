import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DATABASE, DatabaseModule } from '../dist/database/database.module.js';

// 替身验证 Nest 注入、单次初始化与关闭，不触发真实数据库连接。
test('database provider is initialized once and closed on application shutdown', async () => {
  let created = 0;
  let closed = 0;
  const database = { close: async () => { closed++; } };
  class TestModule {}
  Module({ imports: [DatabaseModule.register(() => { created++; return database; })] })(TestModule);
  const app = await NestFactory.createApplicationContext(TestModule, { logger: false });
  assert.equal(app.get(DATABASE), database);
  assert.equal(created, 1);
  assert.equal(closed, 0);
  await app.close();
  assert.equal(closed, 1);
});
