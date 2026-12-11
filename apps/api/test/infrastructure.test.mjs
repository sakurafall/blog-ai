import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Body,
  Controller,
  Get,
  HttpException,
  Module,
  Post,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { z } from "zod";
import { loadConfig } from "../dist/config/config.js";
import { AppError, ErrorCode } from "../dist/common/errors.js";
import { AllExceptionsFilter } from "../dist/common/http/exception.filter.js";
import { ZodValidationPipe } from "../dist/common/http/zod-validation.pipe.js";
import { AppModule } from "../dist/app.module.js";

// 集成测试只使用测试密钥和惰性数据库提供者，不连接真实数据库。
process.env.API_JWT_SECRET = Buffer.alloc(32, 1).toString("base64url");

test("configuration validates defaults and rejects invalid values without exposing them", () => {
  assert.deepEqual(loadConfig({}), { nodeEnv: "development", port: 3001 });
  assert.equal(loadConfig({ PORT: "4321", NODE_ENV: "production" }).port, 4321);
  for (const PORT of ["", "0", "65536", "3.5", "secret"]) {
    assert.throws(
      () => loadConfig({ PORT }),
      (error) =>
        error.message.includes("PORT") && !error.message.includes("secret"),
    );
  }
  assert.throws(() => loadConfig({ NODE_ENV: "invalid" }), /NODE_ENV/);
});

test("pipe validates and transforms using its supplied schema", () => {
  const pipe = new ZodValidationPipe(
    z.object({ count: z.coerce.number().int().positive() }),
  );
  assert.deepEqual(pipe.transform({ count: "2" }), { count: 2 });
  assert.throws(
    () => pipe.transform({ count: 0 }),
    (error) =>
      error instanceof AppError && error.code === ErrorCode.VALIDATION_ERROR,
  );
});

class TestController {
  echo(body) {
    return body;
  }
  appError() {
    throw new AppError(ErrorCode.CONFLICT, "Already exists");
  }
  httpError() {
    throw new HttpException("private detail", 403);
  }
  unknown() {
    throw new Error("private secret");
  }
}
Controller("test")(TestController);
for (const [method, decorator] of [
  ["echo", Post()],
  ["appError", Get("app")],
  ["httpError", Get("http")],
  ["unknown", Get("unknown")],
]) {
  decorator(
    TestController.prototype,
    method,
    Object.getOwnPropertyDescriptor(TestController.prototype, method),
  );
}
Body(new ZodValidationPipe(z.object({ name: z.string().min(1) })))(
  TestController.prototype,
  "echo",
  0,
);
class TestModule {}
Module({ imports: [AppModule], controllers: [TestController] })(TestModule);

test("HTTP health, route validation and safe exception mapping", async () => {
  const app = await NestFactory.create(TestModule, { logger: false });
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  try {
    let res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
    const post = (body) =>
      fetch(`${base}/test`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    res = await post({ name: "ok" });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { name: "ok" });
    res = await post({ name: "" });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), {
      code: "VALIDATION_ERROR",
      message: "Invalid request",
    });
    for (const [path, status, code, message] of [
      ["app", 409, "CONFLICT", "Already exists"],
      ["http", 403, "FORBIDDEN", "Request failed"],
      ["unknown", 500, "INTERNAL_ERROR", "Internal server error"],
      ["missing", 404, "NOT_FOUND", "Not found"],
    ]) {
      res = await fetch(`${base}/test/${path}`);
      assert.equal(res.status, status);
      assert.deepEqual(await res.json(), { code, message });
    }
  } finally {
    await app.close();
  }
});
