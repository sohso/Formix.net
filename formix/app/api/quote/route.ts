import { quoteSchema } from '@/lib/schemas';
import { buildQuote, QuoteError } from '@/lib/quote';
import { bad, json } from '@/lib/api';
import { limited } from '@/lib/ratelimit';

export async function POST(req: Request) {
  if (limited(req, 'quote', 60)) return bad('rate', 429);
  const p = quoteSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  try {
    const { quote } = await buildQuote(p.data);
    return json(quote);
  } catch (e) {
    if (e instanceof QuoteError) return bad(e.code, e.status);
    console.error('[quote]', e);
    return bad('server', 500);
  }
}
