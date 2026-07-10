import { NextRequest, NextResponse } from 'next/server';
import { signSession, SESSION_COOKIE, SessionUser } from '@/lib/auth';
import { hrmLogin } from '@/lib/hrm';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
  }

  let user: SessionUser | null = null;
  let hrmToken: string | undefined;
  let hrmUnreachable = false;

  // 1) Try the HRM backend first — employees sign in with their HRM credentials
  try {
    const result = await hrmLogin(email, password);
    if (result) {
      user = {
        id: result.user._id || result.user.id || email,
        name: result.user.name || email,
        email: result.user.email || email,
        role: result.user.role || 'employee',
        source: 'hrm',
      };
      hrmToken = result.token;
    }
  } catch {
    hrmUnreachable = true;
  }

  // 2) Fallback local admin (also covers first-time setup before HRM is wired up)
  if (!user && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
      user = { id: 'local-admin', name: 'Administrator', email, role: 'admin', source: 'local' };
    }
  }

  if (!user) {
    return NextResponse.json(
      { error: hrmUnreachable ? 'HRM backend unreachable and local credentials did not match' : 'Invalid credentials' },
      { status: 401 }
    );
  }

  const token = await signSession(user);
  const res = NextResponse.json({ user });
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: 60 * 60 * 12,
    path: '/',
  });
  // Keep the HRM token (httpOnly) so we can proxy employee-directory requests
  if (hrmToken) {
    res.cookies.set('hrm_token', hrmToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: 60 * 60 * 12,
      path: '/',
    });
  }
  return res;
}
