import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-me');
const PUBLIC_API = ['/api/auth/login', '/api/cron/check'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_API.some((p) => pathname.startsWith(p))) return NextResponse.next();

  const token = req.cookies.get('pm_token')?.value;
  let authenticated = false;
  if (token) {
    try {
      await jwtVerify(token, SECRET);
      authenticated = true;
    } catch {
      authenticated = false;
    }
  }

  if (pathname.startsWith('/api')) {
    if (!authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Page routes
  if (pathname.startsWith('/login')) {
    return authenticated ? NextResponse.redirect(new URL('/dashboard', req.url)) : NextResponse.next();
  }
  if (!authenticated) {
    return NextResponse.redirect(new URL('/login', req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/api/:path*'],
};
