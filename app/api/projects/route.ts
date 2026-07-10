import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Project } from '@/lib/models';

export async function GET() {
  await connectDB();
  const projects = await Project.find()
    .sort({ updatedAt: -1 })
    .populate('applications', 'name url currentStatus lastCheckedAt');
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  await connectDB();
  const body = await req.json().catch(() => null);
  if (!body?.name) return NextResponse.json({ error: 'name is required' }, { status: 400 });
  try {
    const project = await Project.create({
      name: body.name,
      description: body.description,
      client: body.client,
      status: body.status || 'planning',
      priority: body.priority || 'medium',
      progress: body.progress ?? 0,
      startDate: body.startDate || undefined,
      deadline: body.deadline || undefined,
      members: body.members || [],
      applications: body.applications || [],
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to create' }, { status: 400 });
  }
}
