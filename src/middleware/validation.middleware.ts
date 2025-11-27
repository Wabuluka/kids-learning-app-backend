import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";
import { ValidationError } from "../utils/errors";

/**
 * Validate request body against Zod schema
 */
export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error: any) {
      console.log("Validation Error:", error);
      const message =
        error.errors?.map((e: any) => e.message).join(", ") ||
        "Validation failed";
      next(new ValidationError(message));
    }
  };
};

/**
 * Validate request params against Zod schema
 */
export const validateParams = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.params);
      next();
    } catch (error: any) {
      const message =
        error.errors?.map((e: any) => e.message).join(", ") ||
        "Validation failed";
      next(new ValidationError(message));
    }
  };
};

/**
 * Validate request query against Zod schema
 */
export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.query);
      next();
    } catch (error: any) {
      const message =
        error.errors?.map((e: any) => e.message).join(", ") ||
        "Validation failed";
      next(new ValidationError(message));
    }
  };
};
