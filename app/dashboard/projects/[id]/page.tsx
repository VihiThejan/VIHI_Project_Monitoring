'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Trash2, Plus, UserPlus, X } from 'lucide-react';
import { Card, Button, Modal, Field, inputCls, Spinner, StatusBadge } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface Member { employeeId: string; name: string; email?: string; position?: string; projectRole?: string }
interface AppRef { _id: string; name: string; url: string; currentStatus: string; type: string }
interface Project {
  _id: string;
  name: string;
  description?: string;
  client?: string;
  status: string;
  priority: string;
  progress: number;
  startDate?: string;
  deadline?: string;
  members: Member[];
  applications: AppRef[];
}
interface Employee { _id: string; name: string; email: string; department?: string; position?: string }

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, mutate, isLoading } = useSWR<{ project: Project }>(`/api/projects/${id}`, fetcher);
  const { data: hrm } = useSWR<{ employees: Employee[]; hrmConnected: boolean; message?: string }>('/api/hrm/employees', fetcher);
  const { data: appsData } = useSWR<{ applications: Array<{ _id: string; name: string }> }>('/api/applications', fetcher);

  const [memberOpen, setMemberOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [projectRole, setProjectRole] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [appOpen, setAppOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState('');
  const [saving, setSaving] = useState(false);

  const project = data?.project;

  async function patch(update: Record<string, unknown>) {
    setSaving(true);
    try {
      await fetch(`/api/projects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });
      await mutate();
    } finally {
      setSaving(false);
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;
    let member: Member | null = null;
    if (selectedEmployee && hrm?.employees) {
      const emp = hrm.employees.find((x) => x._id === selectedEmployee);
      if (emp) member = { employeeId: emp._id, name: emp.name, email: emp.email, position: emp.position, projectRole };
    } else if (manualName) {
      member = { employeeId: `manual-${Date.now()}`, name: manualName, email: manualEmail || undefined, projectRole };
    }
    if (!member) return;
    await patch({ members: [...project.members, member] });
    setMemberOpen(false);
    setSelectedEmployee('');
    setProjectRole('');
    setManualName('');
    setManualEmail('');
  }

  async function removeMember(employeeId: string) {
    if (!project) return;
    await patch({ members: project.members.filter((m) => m.employeeId !== employeeId) });
  }

  async function linkApp(e: React.FormEvent) {
    e.preventDefault();
    if (!project || !selectedApp) return;
    await patch({ applications: [...project.applications.map((a) => a._id), selectedApp] });
    setAppOpen(false);
    setSelectedApp('');
  }

  async function unlinkApp(appId: string) {
    if (!project) return;
    await patch({ applications: project.applications.filter((a) => a._id !== appId).map((a) => a._id) });
  }

  async function deleteProject() {
    if (!confirm(`Delete project "${project?.name}"?`)) return;
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    router.push('/dashboard/projects');
  }

  if (isLoading || !project) return <Spinner />;

  const availableApps = (appsData?.applications || []).filter(
    (a) => !project.applications.some((pa) => pa._id === a._id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          {project.client && <p className="text-sm text-gray-500">Client: {project.client}</p>}
          {project.description && <p className="mt-1 max-w-2xl text-sm text-gray-500">{project.description}</p>}
        </div>
        <Button variant="danger" onClick={deleteProject}>
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      </div>

      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Status">
            <select className={inputCls} value={project.status} disabled={saving} onChange={(e) => patch({ status: e.target.value })}>
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="on-hold">On hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </Field>
          <Field label="Priority">
            <select className={inputCls} value={project.priority} disabled={saving} onChange={(e) => patch({ priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </Field>
          <Field label={`Progress — ${project.progress}%`}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              defaultValue={project.progress}
              disabled={saving}
              onMouseUp={(e) => patch({ progress: Number((e.target as HTMLInputElement).value) })}
              onTouchEnd={(e) => patch({ progress: Number((e.target as HTMLInputElement).value) })}
              className="mt-2 w-full accent-brand-600"
            />
          </Field>
          <Field label="Start date">
            <input
              className={inputCls}
              type="date"
              defaultValue={project.startDate ? format(new Date(project.startDate), 'yyyy-MM-dd') : ''}
              onBlur={(e) => e.target.value && patch({ startDate: e.target.value })}
            />
          </Field>
          <Field label="Deadline">
            <input
              className={inputCls}
              type="date"
              defaultValue={project.deadline ? format(new Date(project.deadline), 'yyyy-MM-dd') : ''}
              onBlur={(e) => e.target.value && patch({ deadline: e.target.value })}
            />
          </Field>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">Team members</h2>
            <Button variant="secondary" onClick={() => setMemberOpen(true)}>
              <UserPlus className="h-4 w-4" /> Add member
            </Button>
          </div>
          {project.members.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">
              No team members assigned. Add employees from the HRM directory.
            </p>
          ) : (
            <div className="divide-y divide-gray-50">
              {project.members.map((m) => (
                <div key={m.employeeId} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                      {m.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{m.name}</p>
                      <p className="text-xs text-gray-400">
                        {[m.projectRole, m.position, m.email].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => removeMember(m.employeeId)} className="rounded p-1.5 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Remove member">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">Linked applications</h2>
            <Button variant="secondary" onClick={() => setAppOpen(true)}>
              <Plus className="h-4 w-4" /> Link app
            </Button>
          </div>
          {project.applications.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-gray-400">
              Link the hosted applications this project delivers to see their live status here.
            </p>
          ) : (
            <div className="divide-y divide-gray-50">
              {project.applications.map((a) => (
                <div key={a._id} className="flex items-center justify-between px-5 py-3">
                  <Link href={`/dashboard/applications/${a._id}`} className="min-w-0">
                    <p className="truncate text-sm font-medium hover:text-brand-600">{a.name}</p>
                    <p className="truncate text-xs text-gray-400">{a.url}</p>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={a.currentStatus} />
                    <button onClick={() => unlinkApp(a._id)} className="rounded p-1.5 text-gray-300 hover:bg-red-50 hover:text-red-600" title="Unlink">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={memberOpen} onClose={() => setMemberOpen(false)} title="Add team member">
        <form onSubmit={addMember} className="space-y-4">
          {hrm?.hrmConnected ? (
            <Field label="Employee (from HRM)">
              <select className={inputCls} value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)}>
                <option value="">— Select employee —</option>
                {(hrm.employees || [])
                  .filter((emp) => !project.members.some((m) => m.employeeId === emp._id))
                  .map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} {emp.position ? `— ${emp.position}` : ''}
                    </option>
                  ))}
              </select>
            </Field>
          ) : (
            <>
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                {hrm?.message || 'HRM directory unavailable'} — add the member manually below.
              </p>
              <Field label="Name">
                <input className={inputCls} value={manualName} onChange={(e) => setManualName(e.target.value)} />
              </Field>
              <Field label="Email (optional)">
                <input className={inputCls} type="email" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} />
              </Field>
            </>
          )}
          <Field label="Role on this project">
            <input className={inputCls} value={projectRole} onChange={(e) => setProjectRole(e.target.value)} placeholder="e.g. Tech Lead, Developer, QA" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMemberOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || (!selectedEmployee && !manualName)}>
              {saving ? 'Adding…' : 'Add member'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={appOpen} onClose={() => setAppOpen(false)} title="Link application">
        <form onSubmit={linkApp} className="space-y-4">
          <Field label="Application">
            <select className={inputCls} value={selectedApp} onChange={(e) => setSelectedApp(e.target.value)}>
              <option value="">— Select application —</option>
              {availableApps.map((a) => (
                <option key={a._id} value={a._id}>{a.name}</option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAppOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !selectedApp}>{saving ? 'Linking…' : 'Link application'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
