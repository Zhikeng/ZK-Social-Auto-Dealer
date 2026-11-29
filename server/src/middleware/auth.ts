import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ZodSchema } from "zod";
import { config } from "../config";

declare global {
  namespace Express {
    interface Request { userId?: string }
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const signToken = (userId: string) => jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: "7d" });

export function verifyToken(token?: string): string | null {
  if (!token) return null;
  try { return (jwt.verify(token, config.jwtSecret) as any).sub as string; } catch { return null; }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  const id = verifyToken(h?.startsWith("Bearer ") ? h.slice(7) : undefined);
  if (!id) return next(new HttpError(401, "Please sign in to continue."));
  req.userId = id;
  next();
}

/** Attaches req.userId when a valid token is present, but never blocks. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  const id = verifyToken(h?.startsWith("Bearer ") ? h.slice(7) : undefined);
  if (id) req.userId = id;
  next();
}

export function parse<T>(schema: ZodSchema<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "));
  return r.data;
}

/** Wraps async handlers so thrown errors reach the error middleware. */
export const wrap = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { fn(req, res, next).catch(next); };
