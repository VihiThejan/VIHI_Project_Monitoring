import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Application, StatusCheck, Incident, Project } from '@/lib/models';
import { computeUptime } from '@/lib/monitor';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  await connectDB();
  const { id } = await params;
  const app = await Application.findById(id);
  if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  const [uptime24h, uptime7d, incidents] = await Promise.all([
    computeUptime(id, 24),
    computeUptime(id, 24 * 7),
    Incident.find({ application: id }).sort({ startedAt: -1 }).limit(10),
  ]);
  return NextResponse.json({ application: app, uptime24h, uptime7d, incidents });
}

export async function PUT(req: NextRequest, { params }: Params) {
  await connectDB();
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  const allowed = [
    'name', 'url', 'type', 'environment', 'description', 'client', 'tags',
    'enabled', 'expectedStatus', 'degradedThresholdMs', 'timeoutMs', 'endpoints',
  ];
  const update: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) update[key] = body[key];
  }
  const app = await Application.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  return NextResponse.json({ application: app });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  await connectDB();
  const { id } = await params;
  const app = await Application.findByIdAndDelete(id);
  if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  await Promise.all([
    StatusCheck.deleteMany({ application: id }),
    Incident.deleteMany({ application: id }),
    Project.updateMany({ applications: id }, { $pull: { applications: id } }),
  ]);
  return NextResponse.json({ ok: true });
}
