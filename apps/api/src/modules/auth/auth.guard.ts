import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { AppError, ErrorCode } from "../../common/errors.js";
import { JwtService, type JwtIdentity } from "./jwt.service.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  /** 只有验签成功的身份才能写入请求，供后续授权使用。 */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: JwtIdentity;
    }>();
    delete request.user;
    const match = /^Bearer ([^\s]+)$/i.exec(
      request.headers.authorization ?? "",
    );
    if (!match)
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid or expired token");
    request.user = await this.jwt.verify(match[1]);
    return true;
  }
}
