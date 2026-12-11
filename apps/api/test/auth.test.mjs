import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import bcrypt from 'bcryptjs';
import { DatabaseModule } from '../dist/database/database.module.js';
import { AppError, ErrorCode } from '../dist/common/errors.js';
import { AuthModule } from '../dist/modules/auth/auth.module.js';
import { AuthService } from '../dist/modules/auth/auth.service.js';
import { USERS_REPOSITORY } from '../dist/modules/users/users.repository.js';

// 测试使用独立的固定密钥，不读取或依赖真实环境密钥。
process.env.API_JWT_SECRET = Buffer.alloc(32, 1).toString('base64url');

// 使用数据库替身贯穿真实模块组合，验证 token 注入和查询边界。
async function createContext(row) {
  const calls = [];
  let closed = 0;
  const database = {
    orm: { public: { User: { where: (filter) => {
      calls.push(['where', filter]);
      return { select: (...fields) => {
        calls.push(['select', fields]);
        return { first: async () => row };
      } };
    } } } },
    close: async () => { closed++; },
  };
  class TestModule {}
  Module({ imports: [DatabaseModule.register(() => database), AuthModule] })(TestModule);
  const app = await NestFactory.createApplicationContext(TestModule, { logger: false });
  return { app, calls, getClosed: () => closed };
}

const hash = await bcrypt.hash('correct password', 4);
const user = { id: 7, email: 'user@example.com', name: 'Example', role: 'ADMIN', passwordHash: hash, secret: 'must not escape' };

test('successful authentication uses the injected repository and returns only safe fields', async () => {
  const { app, calls, getClosed } = await createContext(user);
  try {
    assert.ok(app.get(USERS_REPOSITORY));
    const result = await app.get(AuthService).validateCredentials(user.email, 'correct password');
    assert.deepEqual(result, { id: '7', email: user.email, name: 'Example', role: 'ADMIN' });
    assert.equal('passwordHash' in result, false);
    assert.equal('secret' in result, false);
    assert.deepEqual(calls, [
      ['where', { email: user.email }],
      ['select', ['id', 'email', 'name', 'role', 'passwordHash']],
    ]);
  } finally { await app.close(); }
  assert.equal(getClosed(), 1);
});

test('missing account and wrong password return the same public error', async () => {
  const errors = [];
  for (const row of [null, user]) {
    const { app } = await createContext(row);
    try {
      await assert.rejects(app.get(AuthService).validateCredentials(user.email, 'wrong'), (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.code, ErrorCode.UNAUTHORIZED);
        errors.push({ code: error.code, message: error.message });
        return true;
      });
    } finally { await app.close(); }
  }
  assert.deepEqual(errors[0], errors[1]);
});

test('non-admin roles follow the existing NextAuth mapping', async () => {
  const { app } = await createContext({ ...user, role: 'OTHER' });
  try {
    const result = await app.get(AuthService).validateCredentials(user.email, 'correct password');
    assert.equal(result.role, 'USER');
  } finally { await app.close(); }
});
