import { NextFunction, Request, Response } from "express";

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  const candidate = Number(err?.statusCode ?? err?.status);
  const status = Number.isInteger(candidate) && candidate >= 400 && candidate <= 599 ? candidate : 500;
  res.status(status).json({
    error: status < 500 && typeof err?.message === "string" ? err.message : "Internal server error",
  });
};
