'use client';

import useSWR from 'swr';
import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, formatDistanceToNow } from 'date-fns';
import { RefreshCw, Trash2, Plus, ExternalLink } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { Card, StatCard, StatusBadge, Button, Modal, Field, inputCls, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface Endpoint {
  _id: string;
  name: string;
  url: string;
  method: string;
  expectedStatus?: number;
  lastStatus?: string;
  lastResponseTimeMs?: number;
  lastHttpStatus?: number;
  lastCheckedAt?: string;
  lastError?: string;
}

interface Detail {
  application: {
    _id: string;
    name: string;
    url: string;
    type: string;
    environment: string;
    client?: string;
    description?: string;
    enabled: boolean;
    currentStatus: string;
    lastCheckedAt?: string;
    lastResponseTimeMs?: number;
    lastHttpStatus?: number;
    lastError?: string;
    endpoints: Endpoint[];
  };
  uptime24h: number | null;
  uptime7d: number | null;
  incidents: Array<{ _id: string; status: string; cause?: string; startedAt: string; resolvedAt?: string; durationMs?: number }>;
}

export default function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, mutate, isLoading } = useSWR<Detail>(`/api/applications/${id}`, fetcher, { refreshInterval: 60000 });
  const { data: history } = useSWR<{ checks: Array<{ status: string; responseTimeMs?: number; checkedAt: string }> }>(
    `/api/applications/${id}/history?hours=24`,
    fetcher,
    { refreshInterval: 60000 }
  );
  const [checking, setChecking] = useState(false);
  const [epOpen, setEpOpen] = useState(false);
  const [epForm, setEpForm] = useState({ name: '', url: '', method: 'GET', expectedStatus: '' });
  const [saving, setSaving] = useState(false);

  async function checkNow() {
    setChecking(true);
    try {
      await fetch(`/api/applications/${id}/check`, { method: 'POST' });
      await mutate();
    } finally {
      setChecking(false);
    }
  }

  async function addEndpoint(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setSaving(true);
    try {
      const endpoints = [
        ...data.application.endpoints.map(({ _id, ...rest }) => rest),
        {
          name: epForm.name,
          url: epForm.url,
          method: epForm.method,
          expectedStatus: epForm.expectedStatus ? Number(epForm.expectedStatus) : undefined,
        },
      ];
      await fetch(`/api/applications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoints }),
      });
      setEpOpen(false);
      setEpForm({ name: '', url: '', method: 'GET', expectedStatus: '' });
      await mutate();
    } finally {
      setSaving(false);
    }
  }

  async function removeEndpoint(endpointId: string) {
    if (!data) return;
    const endpoints = data.application.endpoints
      .filter((ep) => ep._id !== endpointId)
      .map(({ _id, ...rest }) => rest);
    await fetch(`/api/applications/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoints }),
    });
    await mutate();
  }

  async function deleteApp() {
    if (!confirm(`Delete "${data?.application.name}" and all its monitoring history?`)) return;
    await fetch(`/api/applications/${id}`, { method: 'DELETE' });
    router.push('/dashboard/applications');
  }

  if (isLoading || !data) return <Spinner />;
  const app = data.application;

  const chartData = (history?.checks || []).map((c) => ({
    time: format(new Date(c.checkedAt), 'HH:mm'),
    responseTime: c.responseTimeMs ?? 0,
    status: c.status,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{app.name}</h1>
            <StatusBadge status={app.currentStatus} />
          </div>
          <a href={app.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-brand-600 hover:underline">
            {app.url} <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {app.description && <p className="mt-1 text-sm text-gray-500">{app.description}</p>}
        </div>
        <div className="flex gap-2">
          <Button onClick={checkNow} disabled={checking}>
            <RefreshCw className={checking ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            {checking ? 'Checking…' : 'Check now'}
          </Button>
          <Button variant="danger" onClick={deleteApp}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Uptime (24h)" value={data.uptime24h != null ? `${data.uptime24h}%` : '—'} accent={data.uptime24h != null && data.uptime24h < 99 ? 'text-amber-600' : 'text-emerald-600'} />
        <StatCard label="Uptime (7d)" value={data.uptime7d != null ? `${data.uptime7d}%` : '—'} />
        <StatCard label="Response time" value={app.lastResponseTimeMs != null ? `${app.lastResponseTimeMs} ms` : '—'} hint={app.lastHttpStatus ? `HTTP ${app.lastHttpStatus}` : undefined} />
        <StatCard
          label="Last checked"
          value={app.lastCheckedAt ? formatDistanceToNow(new Date(app.lastCheckedAt), { addSuffix: true }) : 'Never'}
        />
      </div>

      {app.lastError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Last error: {app.lastError}
        </div>
      )}

      <Card className="p-5">
        <h2 className="mb-4 font-semibold">Response time — last 24 hours</h2>
        {chartData.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">
            No check history yet. Run &quot;Check now&quot; or set up the cron job to collect data.
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="rt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b6ef5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3b6ef5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={40} />
                <YAxis tick={{ fontSize: 11 }} unit=" ms" width={70} />
                <Tooltip />
                <Area type="monotone" dataKey="responseTime" stroke="#3b6ef5" fill="url(#rt)" strokeWidth={2} name="Response time (ms)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">API endpoints</h2>
          <Button variant="secondary" onClick={() => setEpOpen(true)}>
            <Plus className="h-4 w-4" /> Add endpoint
          </Button>
        </div>
        {app.endpoints.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">
            No API endpoints registered. Add the key endpoints of this application to monitor them individually.
          </p>
        ) : (
          <div className="divide-y divide-gray-50">
            {app.endpoints.map((ep) => (
              <div key={ep._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    <span className="mr-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-mono text-gray-600">{ep.method}</span>
                    {ep.name}
                  </p>
                  <p className="truncate text-xs text-gray-400">{ep.url}</p>
                  {ep.lastError && <p className="truncate text-xs text-red-500">{ep.lastError}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {ep.lastResponseTimeMs != null && <span className="text-xs text-gray-400">{ep.lastResponseTimeMs} ms</span>}
                  <StatusBadge status={ep.lastStatus || 'unknown'} />
                  <button onClick={() => removeEndpoint(ep._id)} className="rounded p-1.5 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Remove endpoint">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">Incident history</h2>
        </div>
        {data.incidents.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">No incidents recorded for this application</p>
        ) : (
          <div className="divide-y divide-gray-50">
            {data.incidents.map((inc) => (
              <div key={inc._id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <p className="font-medium">{inc.cause || 'Unavailable'}</p>
                  <p className="text-xs text-gray-400">
                    {format(new Date(inc.startedAt), 'PPp')}
                    {inc.resolvedAt && ` → resolved ${format(new Date(inc.resolvedAt), 'PPp')}`}
                    {inc.durationMs != null && ` (${Math.round(inc.durationMs / 60000)} min)`}
                  </p>
                </div>
                <span className={inc.status === 'open' ? 'rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700' : 'rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600'}>
                  {inc.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={epOpen} onClose={() => setEpOpen(false)} title="Add API endpoint">
        <form onSubmit={addEndpoint} className="space-y-4">
          <Field label="Name">
            <input className={inputCls} required value={epForm.name} onChange={(e) => setEpForm({ ...epForm, name: e.target.value })} placeholder="e.g. Auth — login" />
          </Field>
          <Field label="URL">
            <input className={inputCls} required type="url" value={epForm.url} onChange={(e) => setEpForm({ ...epForm, url: e.target.value })} placeholder="https://api.example.com/health" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Method">
              <select className={inputCls} value={epForm.method} onChange={(e) => setEpForm({ ...epForm, method: e.target.value })}>
                <option>GET</option>
                <option>HEAD</option>
                <option>POST</option>
              </select>
            </Field>
            <Field label="Expected HTTP status (optional)">
              <input className={inputCls} type="number" value={epForm.expectedStatus} onChange={(e) => setEpForm({ ...epForm, expectedStatus: e.target.value })} placeholder="200" />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEpOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Add endpoint'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
