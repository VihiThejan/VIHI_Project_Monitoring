import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Application } from '@/lib/models';
import { checkApplication } from '@/lib/monitor';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const app = await Application.findById(id);
  if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  const checked = await checkApplication(app);
  return NextResponse.json({ application: checked });
}
