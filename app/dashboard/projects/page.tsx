'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { useState } from 'react';
import { format } from 'date-fns';
import { Plus, Users } from 'lucide-react';
import { Card, Button, Modal, Field, inputCls, Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { cn, fetcher } from '@/lib/utils';

interface Project {
  _id: string;
  name: string;
  description?: string;
  client?: string;
  status: string;
  priority: string;
  progress: number;
  deadline?: string;
  members: Array<{ employeeId: string; name: string; projectRole?: string }>;
  applications: Array<{ _id: string; name: string; currentStatus: string }>;
}

const PROJECT_STATUS_STYLE: Record<string, string> = {
  planning: 'bg-sky-100 text-sky-700',
  active: 'bg-emerald-100 text-emerald-700',
  'on-hold': 'bg-amber-100 text-amber-700',
  completed: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-100 text-red-700',
};

const PRIORITY_STYLE: Record<string, string> = {
  low: 'text-gray-400',
  medium: 'text-sky-600',
  high: 'text-amber-600',
  critical: 'text-red-600',
};

const EMPTY_FORM = { name: '', description: '', client: '', status: 'planning', priority: 'medium', deadline: '' };

export default function ProjectsPage() {
  const { data, mutate, isLoading } = useSWR<{ projects: Project[] }>('/api/projects', fetcher);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, deadline: form.deadline || undefined }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || 'Failed to create project');
        return;
      }
      setOpen(false);
      setForm(EMPTY_FORM);
      await mutate();
    } finally {
      setSaving(false);
    }
  }

  if (isLoading || !data) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-sm text-gray-500">Software projects, linked applications, and HRM-staffed teams</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New project
        </Button>
      </div>

      {data.projects.length === 0 ? (
        <EmptyState title="No projects yet" hint="Create a project and assign team members from the HRM system" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.projects.map((p) => (
            <Link key={p._id} href={`/dashboard/projects/${p._id}`}>
              <Card className="flex h-full flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{p.name}</p>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium capitalize', PROJECT_STATUS_STYLE[p.status])}>
                    {p.status}
                  </span>
                </div>
                {p.client && <p className="mt-0.5 text-xs text-gray-400">Client: {p.client}</p>}
                {p.description && <p className="mt-2 line-clamp-2 text-sm text-gray-500">{p.description}</p>}

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-xs text-gray-400">
                    <span>Progress</span>
                    <span>{p.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-gray-100">
                    <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${p.progress}%` }} />
                  </div>
                </div>

                {p.applications.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.applications.map((a) => (
                      <span key={a._id} className="inline-flex items-center gap-1 rounded bg-gray-50 px-2 py-0.5 text-xs text-gray-600">
                        <StatusBadge status={a.currentStatus} className="!border-0 !bg-transparent !p-0" />
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto flex items-center justify-between pt-4 text-xs text-gray-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {p.members.length} member{p.members.length !== 1 ? 's' : ''}
                  </span>
                  <span className={cn('font-medium capitalize', PRIORITY_STYLE[p.priority])}>{p.priority}</span>
                  {p.deadline && <span>Due {format(new Date(p.deadline), 'MMM d, yyyy')}</span>}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New project">
        <form onSubmit={createProject} className="space-y-4">
          <Field label="Project name">
            <input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Delmage Broker Management System" />
          </Field>
          <Field label="Description">
            <textarea className={inputCls} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Client">
              <input className={inputCls} value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} />
            </Field>
            <Field label="Deadline">
              <input className={inputCls} type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </Field>
            <Field label="Status">
              <select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="on-hold">On hold</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
            <Field label="Priority">
              <select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </Field>
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create project'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
