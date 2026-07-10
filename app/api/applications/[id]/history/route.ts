import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { StatusCheck } from '@/lib/models';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const hours = Math.min(Number(req.nextUrl.searchParams.get('hours')) || 24, 24 * 30);
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  const checks = await StatusCheck.find({
    application: id,
    endpointId: { $exists: false },
    checkedAt: { $gte: since },
  })
    .sort({ checkedAt: 1 })
    .limit(2000)
    .select('status httpStatus responseTimeMs error checkedAt');
  return NextResponse.json({ checks });
}
