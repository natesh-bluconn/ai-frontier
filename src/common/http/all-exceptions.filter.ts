import { STATUS_CODES } from 'node:http';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

const INTERNAL_ERROR_MESSAGE = 'Internal server error';
const MESSAGE_SEPARATOR = '; ';

function statusName(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? 'Error';
}

function readString(source: object, key: string): string | undefined {
  const value: unknown = Reflect.get(source, key);
  return typeof value === 'string' ? value : undefined;
}

function readMessage(source: object): string | undefined {
  const value: unknown = Reflect.get(source, 'message');
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(String).join(MESSAGE_SEPARATOR);
  }
  return undefined;
}

export function toErrorBody(exception: unknown): ErrorBody {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const response = exception.getResponse();
    if (typeof response === 'string') {
      return { statusCode, error: statusName(statusCode), message: response };
    }
    return {
      statusCode,
      error: readString(response, 'error') ?? statusName(statusCode),
      message: readMessage(response) ?? exception.message,
    };
  }
  if (exception instanceof ZodError) {
    const message = exception.issues
      .map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`)
      .join(MESSAGE_SEPARATOR);
    return { statusCode: HttpStatus.BAD_REQUEST, error: statusName(HttpStatus.BAD_REQUEST), message };
  }
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    error: statusName(HttpStatus.INTERNAL_SERVER_ERROR),
    message: INTERNAL_ERROR_MESSAGE,
  };
}

/** Every error leaves the API as `{ statusCode, error, message }` (API_ROADMAP section 3). */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = toErrorBody(exception);
    if (body.statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const detail = exception instanceof Error ? (exception.stack ?? exception.message) : String(exception);
      this.logger.error(`${request.method} ${request.path} -> ${body.statusCode}: ${detail}`);
    }
    if (response.headersSent) {
      return;
    }
    response.status(body.statusCode).json(body);
  }
}
