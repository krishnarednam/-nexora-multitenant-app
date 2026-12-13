import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { logger } from './logger.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) => new HttpError(400, 'bad_request', msg, details);
export const unauthorized = (msg = 'Please sign in again.') => new HttpError(401, 'unauthorized', msg);
export const forbidden = (msg = 'You do not have access to this.') => new HttpError(403, 'forbidden', msg);
export const notFound = (msg = 'Not found.') => new HttpError(404, 'not_found', msg);
export const conflict = (msg: string) => new HttpError(409, 'conflict', msg);

/** A calendar date that really exists (rejects 2026-02-31, which Postgres would refuse). */
export const DateOnly = z.iso.date('Use a real date as YYYY-MM-DD.');

/** Validates input with zod and throws a readable 400 on failure. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const fields: Record<string, string> = {};
    for (const issue of r.error.issues) fields[issue.path.join('.') || '_'] ??= issue.message;
    throw badRequest('Please check the highlighted fields.', { fields });
  }
  return r.data;
}

/** Foreign key column → the request field it came from. */
const LINKED_FIELDS: Record<string, string> = {
  category_id: 'categoryId', assignee_id: 'assigneeId', department_id: 'departmentId',
};

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  const { code: pgCode, constraint } = err as { code?: string; constraint?: string };
  if (pgCode === '23505') {
    return res.status(409).json({ error: { code: 'conflict', message: 'That value is already in use.' } });
  }
  if (pgCode === '23503') {
    // Foreign key: the linked record does not exist in this company.
    const field = Object.entries(LINKED_FIELDS).find(([col]) => constraint?.includes(col))?.[1];
    const message = 'The selected option no longer exists. Please choose another.';
    return res.status(400).json({
      error: { code: 'bad_request', message, details: field ? { fields: { [field]: message } } : undefined },
    });
  }
  if (pgCode === '22007' || pgCode === '22008') {
    return res.status(400).json({ error: { code: 'bad_request', message: 'One of the dates is not valid.' } });
  }
  if (pgCode === '42501') {
    // Row Level Security refused the write: treat as forbidden, never leak details.
    return res.status(403).json({ error: { code: 'forbidden', message: 'You do not have access to this.' } });
  }
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'bad_request', message: 'Invalid JSON body.' } });
  }
  logger.error({ err, path: req.path }, 'unhandled error');
  res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong. Please try again.' } });
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Keyset cursor helpers (created_at + id), opaque to the client.
export function encodeCursor(createdAt: Date | string, id: string) {
  return Buffer.from(`${new Date(createdAt).toISOString()}|${id}`).toString('base64url');
}
export function decodeCursor(cursor?: string, idPattern: RegExp = UUID): { ts: string; id: string } | null {
  if (!cursor) return null;
  const [ts, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  if (!ts || !id || Number.isNaN(Date.parse(ts)) || !idPattern.test(id)) throw badRequest('Invalid cursor.');
  return { ts, id };
}
