import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Application, Incident, Project } from '@/lib/models';
import { seedDefaultApplications } from '@/lib/seed';

export async function GET() {
  await connectDB();
  await seedDefaultApplications();

  const [apps, openIncidents, recentIncidents, projects] = await Promise.all([
    Application.find().sort({ name: 1 }),
    Incident.countDocuments({ status: 'open' }),
    Incident.find().sort({ startedAt: -1 }).limit(8).populate('application', 'name url'),
    Project.find().sort({ updatedAt: -1 }),
  ]);

  const statusCounts = { up: 0, degraded: 0, down: 0, unknown: 0 };
  for (const app of apps) statusCounts[app.currentStatus] += 1;

  const projectCounts: Record<string, number> = {};
  for (const p of projects) projectCounts[p.status] = (projectCounts[p.status] || 0) + 1;

  return NextResponse.json({
    applications: apps,
    statusCounts,
    openIncidents,
    recentIncidents,
    projects: projects.slice(0, 6),
    projectCounts,
    totals: { applications: apps.length, projects: projects.length },
  });
}
