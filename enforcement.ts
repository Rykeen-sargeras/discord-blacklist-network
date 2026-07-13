import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { HttpError } from '../lib/http.js';

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (request, _response, next) => {
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return next(new HttpError(400, 'VALIDATION_ERROR', 'Invalid request body.', parsed.error.flatten()));
    }
    request.body = parsed.data;
    next();
  };
}

export function parseQuery<T>(schema: ZodTypeAny, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid query.', parsed.error.flatten());
  return parsed.data as T;
}
