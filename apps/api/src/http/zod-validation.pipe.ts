import { Injectable, PipeTransform } from "@nestjs/common";
import { z } from "zod";
import { AppError, ErrorCode } from "../errors.js";

@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<
  unknown,
  z.output<T>
> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (!result.success)
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Invalid request");
    return result.data;
  }
}
