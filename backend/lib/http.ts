import { Request, Response, NextFunction } from "express";
import { z, ZodSchema } from "zod";
import { fieldErrors } from "./validate";

/** Wrap async handlers so rejected promises reach the error middleware. */
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** Parse a request body; sends a 400 with field errors and returns null on failure. */
export function parseBody<T extends ZodSchema>(schema: T, req: Request, res: Response): z.infer<T> | null {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: "Please check the highlighted fields.", fields: fieldErrors(result.error) });
    return null;
  }
  return result.data;
}
