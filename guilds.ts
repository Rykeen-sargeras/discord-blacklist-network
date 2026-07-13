import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../lib/http.js';
import { logger } from '../lib/logger.js';

export const notFound: RequestHandler = (request, _response, next) => {
  next(new HttpError(404, 'NOT_FOUND', `No route exists for ${request.method} ${request.path}.`));
};

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }
  logger.error({ error, method: request.method, path: request.path }, 'Unhandled API error');
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' },
  });
};
