import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { seedDefaultApplications } from '@/lib/seed';
import { runAllChecks } from '@/lib/monitor';

export const maxDuration = 60;

/**
 * Runs health checks for all enabled applications.
 * Call this every 1-5 minutes from Vercel Cron, GitHub Actions, or any external cron:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/check
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  const provided = auth.replace(/^Bearer\s+/i, '') || req.nextUrl.searchParams.get('secret') || '';
  if (!secret || provided !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  await connectDB();
  await seedDefaultApplications();
  const summary = await runAllChecks();
  return NextResponse.json({ ok: true, ...summary, at: new Date().toISOString() });
}
