import { NextResponse } from 'next/server';
import { getAdminUser } from '@/lib/auth';

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const bad = (error: string, status = 400, extra?: object) => NextResponse.json({ error, ...extra }, { status });

export async function adminOr401() {
  const user = await getAdminUser();
  return user ? null : bad('unauthorized', 401);
}

/** Flatten zod issues into { field: messageKey } for the UI to translate. */
export function fieldErrors(issues: { path: (string | number)[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0] ?? '_')] ??= i.message;
  return out;
}
