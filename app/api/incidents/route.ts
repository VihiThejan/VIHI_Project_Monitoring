import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Incident } from '@/lib/models';

export async function GET(req: NextRequest) {
  await connectDB();
  const status = req.nextUrl.searchParams.get('status');
  const filter = status === 'open' || status === 'resolved' ? { status } : {};
  const incidents = await Incident.find(filter)
    .sort({ startedAt: -1 })
    .limit(100)
    .populate('application', 'name url currentStatus');
  return NextResponse.json({ incidents });
}
