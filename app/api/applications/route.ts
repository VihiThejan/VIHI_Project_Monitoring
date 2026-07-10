import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Application } from '@/lib/models';
import { seedDefaultApplications } from '@/lib/seed';

export async function GET() {
  await connectDB();
  await seedDefaultApplications();
  const apps = await Application.find().sort({ name: 1 });
  return NextResponse.json({ applications: apps });
}

export async function POST(req: NextRequest) {
  await connectDB();
  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.url) {
    return NextResponse.json({ error: 'name and url are required' }, { status: 400 });
  }
  try {
    const app = await Application.create({
      name: body.name,
      url: body.url,
      type: body.type || 'webapp',
      environment: body.environment || 'production',
      description: body.description,
      client: body.client,
      tags: body.tags || [],
      expectedStatus: body.expectedStatus || undefined,
      endpoints: body.endpoints || [],
    });
    return NextResponse.json({ application: app }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to create' }, { status: 400 });
  }
}
