import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { AppError, ErrorCode } from "../errors.js";

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
};
const codesByStatus: Partial<Record<number, ErrorCode>> = {
  400: ErrorCode.BAD_REQUEST,
  401: ErrorCode.UNAUTHORIZED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  409: ErrorCode.CONFLICT,
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host
      .switchToHttp()
      .getResponse<{ status(code: number): { json(body: unknown): void } }>();
    let status = 500;
    let code: ErrorCode = ErrorCode.INTERNAL_ERROR;
    let message = "Internal server error";
    if (exception instanceof AppError) {
      code = exception.code;
      status = statusByCode[code] ?? 500;
      if (status < 500) message = exception.message;
    } else if (exception instanceof HttpException) {
      const candidate = exception.getStatus();
      status =
        Number.isInteger(candidate) && candidate >= 400 && candidate <= 599
          ? candidate
          : 500;
      code =
        codesByStatus[status] ??
        (status < 500 ? ErrorCode.BAD_REQUEST : ErrorCode.INTERNAL_ERROR);
      // Never expose arbitrary exception payloads, which may contain sensitive details.
      if (status < 500)
        message = status === 404 ? "Not found" : "Request failed";
    }
    if (status >= 500)
      this.logger.error(`Request failed with status ${status} (${code})`);
    response.status(status).json({ code, message });
  }
}
