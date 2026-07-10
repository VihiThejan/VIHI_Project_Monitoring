'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Globe, FolderKanban, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Card, StatCard, StatusBadge, Button, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface Overview {
  applications: Array<{
    _id: string;
    name: string;
    url: string;
    currentStatus: string;
    lastResponseTimeMs?: number;
    lastCheckedAt?: string;
    environment: string;
    type: string;
  }>;
  statusCounts: { up: number; degraded: number; down: number; unknown: number };
  openIncidents: number;
  recentIncidents: Array<{
    _id: string;
    status: string;
    cause?: string;
    startedAt: string;
    resolvedAt?: string;
    application?: { _id: string; name: string };
  }>;
  projects: Array<{ _id: string; name: string; status: string; priority: string; progress: number; client?: string }>;
  totals: { applications: number; projects: number };
}

export default function OverviewPage() {
  const { data, mutate, isLoading } = useSWR<Overview>('/api/overview', fetcher, { refreshInterval: 60000 });
  const [checking, setChecking] = useState(false);

  async function checkAll() {
    if (!data) return;
    setChecking(true);
    try {
      await Promise.allSettled(
        data.applications.map((app) => fetch(`/api/applications/${app._id}/check`, { method: 'POST' }))
      );
      await mutate();
    } finally {
      setChecking(false);
    }
  }

  if (isLoading || !data) return <Spinner />;

  const { statusCounts } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="text-sm text-gray-500">Live status of all hosted applications and projects</p>
        </div>
        <Button onClick={checkAll} disabled={checking}>
          <RefreshCw className={checking ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          {checking ? 'Checking…' : 'Check all now'}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Operational"
          value={statusCounts.up}
          hint={`of ${data.totals.applications} applications`}
          accent="text-emerald-600"
          icon={<CheckCircle2 className="h-6 w-6" />}
        />
        <StatCard
          label="Degraded / Down"
          value={`${statusCounts.degraded} / ${statusCounts.down}`}
          accent={statusCounts.down > 0 ? 'text-red-600' : statusCounts.degraded > 0 ? 'text-amber-600' : undefined}
          icon={<AlertTriangle className="h-6 w-6" />}
        />
        <StatCard label="Open incidents" value={data.openIncidents} accent={data.openIncidents > 0 ? 'text-red-600' : undefined} icon={<AlertTriangle className="h-6 w-6" />} />
        <StatCard label="Projects" value={data.totals.projects} icon={<FolderKanban className="h-6 w-6" />} />
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">Hosted applications</h2>
          <Link href="/dashboard/applications" className="text-sm font-medium text-brand-600 hover:underline">
            Manage →
          </Link>
        </div>
        <div className="divide-y divide-gray-50">
          {data.applications.map((app) => (
            <Link
              key={app._id}
              href={`/dashboard/applications/${app._id}`}
              className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Globe className="h-4 w-4 shrink-0 text-gray-300" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{app.name}</p>
                  <p className="truncate text-xs text-gray-400">{app.url}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4 text-right">
                <div className="hidden text-xs text-gray-400 sm:block">
                  {app.lastResponseTimeMs != null && <p>{app.lastResponseTimeMs} ms</p>}
                  {app.lastCheckedAt && (
                    <p>checked {formatDistanceToNow(new Date(app.lastCheckedAt), { addSuffix: true })}</p>
                  )}
                </div>
                <StatusBadge status={app.currentStatus} />
              </div>
            </Link>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">Recent incidents</h2>
            <Link href="/dashboard/incidents" className="text-sm font-medium text-brand-600 hover:underline">
              All →
            </Link>
          </div>
          {data.recentIncidents.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">No incidents recorded 🎉</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.recentIncidents.map((inc) => (
                <div key={inc._id} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{inc.application?.name || 'Unknown app'}</p>
                    <p className="truncate text-xs text-gray-400">
                      {inc.cause || 'Unavailable'} · {formatDistanceToNow(new Date(inc.startedAt), { addSuffix: true })}
                    </p>
                  </div>
                  <span
                    className={
                      inc.status === 'open'
                        ? 'rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700'
                        : 'rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600'
                    }
                  >
                    {inc.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">Active projects</h2>
            <Link href="/dashboard/projects" className="text-sm font-medium text-brand-600 hover:underline">
              All →
            </Link>
          </div>
          {data.projects.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">No projects yet — create one from the Projects page</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.projects.map((p) => (
                <Link key={p._id} href={`/dashboard/projects/${p._id}`} className="block px-5 py-3 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <span className="text-xs capitalize text-gray-400">{p.status}</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-gray-100">
                    <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${p.progress}%` }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
