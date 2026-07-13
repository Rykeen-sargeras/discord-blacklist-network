import { Router } from 'express';
import { CSRF_HEADER_NAME } from '@blacklist/config';
import { getOrCreateCsrfToken } from '../middleware/csrf.js';

export const securityRouter = Router();
securityRouter.get('/csrf', (request, response) => {
  response.json({ token: getOrCreateCsrfToken(request.session), headerName: CSRF_HEADER_NAME });
});
