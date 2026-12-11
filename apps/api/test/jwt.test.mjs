import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Controller, Get, Module, Req, UseGuards } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { SignJWT, decodeJwt } from "jose";
import { AllExceptionsFilter } from "../dist/common/http/exception.filter.js";
import { AuthGuard } from "../dist/modules/auth/auth.guard.js";
import { JWT_SECRET, JwtService, loadJwtSecret } from "../dist/modules/auth/jwt.service.js";

const key = Buffer.alloc(32, 7);
const service = new JwtService(key);
const identity = { id: "7", role: "ADMIN" };

test("JWT configuration rejects missing or malformed keys without exposing values", () => {
  for (const value of [undefined, "secret", "!".repeat(43), "a".repeat(43)]) {
    assert.throws(() => loadJwtSecret({ API_JWT_SECRET: value }), /API_JWT_SECRET/);
  }
  assert.deepEqual(loadJwtSecret({ API_JWT_SECRET: key.toString("base64url") }), key);
});

test("signed token contains only intended claims and verifies the identity", async () => {
  const token = await service.sign({ ...identity, email: "private@example.com", password: "private" });
  const claims = decodeJwt(token);
  assert.deepEqual(Object.keys(claims).sort(), ["aud", "exp", "iat", "iss", "role", "sub"]);
  assert.equal(claims.exp - claims.iat, 900);
  assert.deepEqual(await service.verify(token), identity);
});

// 用独立签名构造异常声明，确保校验不仅依赖签名有效。
test("rejects expired, forged, malformed and wrong-purpose tokens", async () => {
  const make = (claims = {}, signingKey = key, alg = "HS256") => new SignJWT({ role: "ADMIN", ...claims })
    .setProtectedHeader({ alg }).setSubject("7").setIssuer("blog-ai-api")
    .setAudience("blog-ai-api").setIssuedAt().setExpirationTime("15m").sign(signingKey);
  const expired = await new SignJWT({ role: "ADMIN" }).setProtectedHeader({ alg: "HS256" })
    .setSubject("7").setIssuer("blog-ai-api").setAudience("blog-ai-api")
    .setIssuedAt(Math.floor(Date.now() / 1000) - 1000).setExpirationTime(Math.floor(Date.now() / 1000) - 1).sign(key);
  const wrongIssuer = await new SignJWT({ role: "ADMIN" }).setProtectedHeader({ alg: "HS256" })
    .setSubject("7").setIssuer("other").setAudience("blog-ai-api").setIssuedAt().setExpirationTime("15m").sign(key);
  const wrongAudience = await new SignJWT({ role: "ADMIN" }).setProtectedHeader({ alg: "HS256" })
    .setSubject("7").setIssuer("blog-ai-api").setAudience("other").setIssuedAt().setExpirationTime("15m").sign(key);
  const missingExpiry = await new SignJWT({ role: "ADMIN" }).setProtectedHeader({ alg: "HS256" })
    .setSubject("7").setIssuer("blog-ai-api").setAudience("blog-ai-api").setIssuedAt().sign(key);
  for (const token of ["invalid", expired, wrongIssuer, wrongAudience, missingExpiry,
    await make({}, Buffer.alloc(32, 8)), await make({ role: "SUPERADMIN" }), await make({}, key, "HS384")]) {
    await assert.rejects(service.verify(token), (error) => error.code === "UNAUTHORIZED");
  }
});

class TestController { identity(request) { return request.user; } }
Controller("protected")(TestController);
Get()(TestController.prototype, "identity", Object.getOwnPropertyDescriptor(TestController.prototype, "identity"));
Req()(TestController.prototype, "identity", 0);
UseGuards(AuthGuard)(TestController);
class TestModule {}
Module({ controllers: [TestController], providers: [AuthGuard, JwtService, { provide: JWT_SECRET, useValue: key }] })(TestModule);

test("HTTP guard allows only a verified bearer identity", async () => {
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, "127.0.0.1");
  const url = `http://127.0.0.1:${app.getHttpServer().address().port}/protected`;
  try {
    for (const authorization of [undefined, "Basic abc", "Bearer invalid", "Bearer a b"]) {
      const res = await fetch(url, { headers: authorization ? { authorization } : {} });
      assert.equal(res.status, 401);
      assert.deepEqual(await res.json(), { code: "UNAUTHORIZED", message: "Invalid or expired token" });
    }
    const res = await fetch(url, { headers: { authorization: `Bearer ${await service.sign(identity)}` } });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), identity);
  } finally { await app.close(); }
});
