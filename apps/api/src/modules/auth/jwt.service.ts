import { Inject, Injectable } from "@nestjs/common";
import { SignJWT, jwtVerify } from "jose";
import { AppError, ErrorCode } from "../../common/errors.js";

export const JWT_SECRET = Symbol("JWT_SECRET");
const ISSUER = "blog-ai-api";
const AUDIENCE = "blog-ai-api";
const LIFETIME_SECONDS = 900;

/** 从独立密钥读取配置；禁止缺省密钥及低于 256 位的密钥。 */
export function loadJwtSecret(env: NodeJS.ProcessEnv): Uint8Array {
  const value = env.API_JWT_SECRET;
  if (!value || !/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new Error("Invalid environment variables: API_JWT_SECRET");
  }
  const key = Buffer.from(value, "base64url");
  if (key.length !== 32 || key.toString("base64url") !== value) {
    throw new Error("Invalid environment variables: API_JWT_SECRET");
  }
  return key;
}

export interface JwtIdentity {
  id: string;
  role: "ADMIN" | "USER";
}

@Injectable()
export class JwtService {
  constructor(@Inject(JWT_SECRET) private readonly secret: Uint8Array) {}

  /** 仅签入授权所需的最小身份信息，JWT 载荷可被持有者读取。 */
  async sign(identity: JwtIdentity): Promise<string> {
    if (
      !identity.id ||
      (identity.role !== "ADMIN" && identity.role !== "USER")
    ) {
      throw new Error("Invalid identity");
    }
    return new SignJWT({ role: identity.role })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(identity.id)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${LIFETIME_SECONDS}s`)
      .sign(this.secret);
  }

  /** 固定算法及令牌用途，并在验签后校验身份字段。 */
  async verify(token: string): Promise<JwtIdentity> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
        requiredClaims: ["sub", "iat", "exp"],
        maxTokenAge: LIFETIME_SECONDS,
      });
      if (
        typeof payload.sub !== "string" ||
        !payload.sub ||
        (payload.role !== "ADMIN" && payload.role !== "USER")
      ) {
        throw new Error("Invalid identity");
      }
      return { id: payload.sub, role: payload.role };
    } catch {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid or expired token");
    }
  }
}
