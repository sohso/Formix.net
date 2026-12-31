import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Refreshes the admin session cookie and gates /admin pages. API routes re-check on their own.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const isLogin = req.nextUrl.pathname === '/admin/login';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return isLogin ? res : NextResponse.redirect(new URL('/admin/login', req.url));

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  if (!data.user && !isLogin) return NextResponse.redirect(new URL('/admin/login', req.url));
  return res;
}

export const config = { matcher: ['/admin/:path*'] };
