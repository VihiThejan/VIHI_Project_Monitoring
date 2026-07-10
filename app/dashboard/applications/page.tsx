'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Plus, RefreshCw, ExternalLink } from 'lucide-react';
import { Card, StatusBadge, Button, Modal, Field, inputCls, Spinner, EmptyState } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface App {
  _id: string;
  name: string;
  url: string;
  type: string;
  environment: string;
  client?: string;
  description?: string;
  currentStatus: string;
  lastResponseTimeMs?: number;
  lastCheckedAt?: string;
  enabled: boolean;
  endpoints: Array<{ _id: string; name: string; lastStatus?: string }>;
}

const EMPTY_FORM = { name: '', url: '', type: 'webapp', environment: 'production', client: '', description: '' };

export default function ApplicationsPage() {
  const { data, mutate, isLoading } = useSWR<{ applications: App[] }>('/api/applications', fetcher, {
    refreshInterval: 60000,
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [checkingId, setCheckingId] = useState<string | null>(null);

  async function createApp(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || 'Failed to create application');
        return;
      }
      setOpen(false);
      setForm(EMPTY_FORM);
      await mutate();
    } finally {
      setSaving(false);
    }
  }

  async function checkNow(id: string) {
    setCheckingId(id);
    try {
      await fetch(`/api/applications/${id}/check`, { method: 'POST' });
      await mutate();
    } finally {
      setCheckingId(null);
    }
  }

  if (isLoading || !data) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Applications</h1>
          <p className="text-sm text-gray-500">All hosted applications, websites and APIs being monitored</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add application
        </Button>
      </div>

      {data.applications.length === 0 ? (
        <EmptyState title="No applications yet" hint="Add your first hosted application to start monitoring" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.applications.map((app) => (
            <Card key={app._id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/dashboard/applications/${app._id}`} className="min-w-0">
                  <p className="truncate font-semibold hover:text-brand-600">{app.name}</p>
                  <p className="truncate text-xs text-gray-400">{app.url}</p>
                </Link>
                <StatusBadge status={app.currentStatus} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded bg-gray-100 px-2 py-0.5 capitalize text-gray-600">{app.type}</span>
                <span className="rounded bg-gray-100 px-2 py-0.5 capitalize text-gray-600">{app.environment}</span>
                {app.client && <span className="rounded bg-brand-50 px-2 py-0.5 text-brand-700">{app.client}</span>}
                {app.endpoints.length > 0 && (
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-600">
                    {app.endpoints.length} API endpoint{app.endpoints.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-gray-50 pt-3 text-xs text-gray-400">
                <span>
                  {app.lastCheckedAt
                    ? `${app.lastResponseTimeMs ?? '—'} ms · ${formatDistanceToNow(new Date(app.lastCheckedAt), { addSuffix: true })}`
                    : 'Never checked'}
                </span>
                <div className="flex items-center gap-1">
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    title="Open site"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    onClick={() => checkNow(app._id)}
                    disabled={checkingId === app._id}
                    className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    title="Check now"
                  >
                    <RefreshCw className={checkingId === app._id ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add application">
        <form onSubmit={createApp} className="space-y-4">
          <Field label="Name">
            <input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. UniHub" />
          </Field>
          <Field label="URL">
            <input className={inputCls} required type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://example.com" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="webapp">Web app</option>
                <option value="website">Website</option>
                <option value="api">API</option>
                <option value="service">Service</option>
              </select>
            </Field>
            <Field label="Environment">
              <select className={inputCls} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
                <option value="production">Production</option>
                <option value="staging">Staging</option>
                <option value="development">Development</option>
              </select>
            </Field>
          </div>
          <Field label="Client (optional)">
            <input className={inputCls} value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="e.g. Delmage" />
          </Field>
          <Field label="Description (optional)">
            <textarea className={inputCls} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Add application'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
