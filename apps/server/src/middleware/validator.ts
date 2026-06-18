import { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';
import { ApiError } from '../utils/api-error';

export interface RequestSchema {
  body?: z.ZodObject<any>;
  query?: z.ZodObject<any>;
  params?: z.ZodObject<any>;
}

export const validate = (schema: RequestSchema) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (schema.params) {
        const parsedParams = await schema.params.parseAsync(req.params);
        for (const key in req.params) {
          delete req.params[key];
        }
        Object.assign(req.params, parsedParams);
      }
      if (schema.query) {
        const parsedQuery = await schema.query.parseAsync(req.query);
        for (const key in req.query) {
          delete req.query[key];
        }
        Object.assign(req.query, parsedQuery);
      }
      if (schema.body) {
        req.body = await schema.body.parseAsync(req.body);
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formattedErrors = error.issues.map((err: z.ZodIssue) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        next(ApiError.badRequest('Validation failed', formattedErrors));
      } else {
        next(error);
      }
    }
  };
};
export default validate;
