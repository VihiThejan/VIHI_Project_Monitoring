'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { Card, Spinner, EmptyState } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface Incident {
  _id: string;
  status: 'open' | 'resolved';
  cause?: string;
  startedAt: string;
  resolvedAt?: string;
  durationMs?: number;
  application?: { _id: string; name: string; url: string; currentStatus: string };
}

export default function IncidentsPage() {
  const { data, isLoading } = useSWR<{ incidents: Incident[] }>('/api/incidents', fetcher, {
    refreshInterval: 60000,
  });

  if (isLoading || !data) return <Spinner />;

  const open = data.incidents.filter((i) => i.status === 'open');
  const resolved = data.incidents.filter((i) => i.status === 'resolved');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Incidents</h1>
        <p className="text-sm text-gray-500">Downtime events detected by the monitoring checks</p>
      </div>

      {data.incidents.length === 0 && (
        <EmptyState title="No incidents recorded" hint="Incidents open automatically when an application goes down" />
      )}

      {open.length > 0 && (
        <Card>
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold text-red-700">Open incidents ({open.length})</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {open.map((inc) => (
              <IncidentRow key={inc._id} inc={inc} />
            ))}
          </div>
        </Card>
      )}

      {resolved.length > 0 && (
        <Card>
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">Resolved</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {resolved.map((inc) => (
              <IncidentRow key={inc._id} inc={inc} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function IncidentRow({ inc }: { inc: Incident }) {
  return (
    <div className="flex items-center justify-between px-5 py-3.5">
      <div className="min-w-0">
        {inc.application ? (
          <Link href={`/dashboard/applications/${inc.application._id}`} className="text-sm font-medium hover:text-brand-600">
            {inc.application.name}
          </Link>
        ) : (
          <p className="text-sm font-medium">Unknown application</p>
        )}
        <p className="truncate text-xs text-gray-400">
          {inc.cause || 'Unavailable'} · started {format(new Date(inc.startedAt), 'PPp')}
          {inc.resolvedAt && ` · resolved after ${Math.max(1, Math.round((inc.durationMs || 0) / 60000))} min`}
        </p>
      </div>
      <span
        className={
          inc.status === 'open'
            ? 'shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700'
            : 'shrink-0 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600'
        }
      >
        {inc.status === 'open' ? `open · ${formatDistanceToNow(new Date(inc.startedAt))}` : 'resolved'}
      </span>
    </div>
  );
}
