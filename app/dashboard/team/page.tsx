'use client';

import useSWR from 'swr';
import { Users } from 'lucide-react';
import { Card, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/utils';

interface Employee {
  _id: string;
  name: string;
  email: string;
  department?: string;
  position?: string;
  staffId?: string;
  status?: string;
  role?: string;
}

export default function TeamPage() {
  const { data, isLoading } = useSWR<{ employees: Employee[]; hrmConnected: boolean; message?: string }>(
    '/api/hrm/employees',
    fetcher
  );

  if (isLoading || !data) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-sm text-gray-500">Employee directory synced live from the VIHI HRM system</p>
      </div>

      {!data.hrmConnected ? (
        <Card className="p-8 text-center">
          <Users className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 font-medium text-gray-600">HRM directory not connected</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-400">
            {data.message || 'Sign in with your HRM credentials (not the local admin) and make sure HRM_API_URL points to the VIHI HRM backend.'}
          </p>
        </Card>
      ) : (
        <Card>
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold">{data.employees.length} employees</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Staff ID</th>
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-5 py-3 font-medium">Position</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.employees.map((e) => (
                  <tr key={e._id} className="hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <p className="font-medium">{e.name}</p>
                      <p className="text-xs text-gray-400">{e.email}</p>
                    </td>
                    <td className="px-5 py-3 text-gray-500">{e.staffId || '—'}</td>
                    <td className="px-5 py-3 text-gray-500">{e.department || '—'}</td>
                    <td className="px-5 py-3 text-gray-500">{e.position || '—'}</td>
                    <td className="px-5 py-3">
                      <span
                        className={
                          e.status === 'active'
                            ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700'
                            : 'rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium capitalize text-gray-600'
                        }
                      >
                        {e.status || 'unknown'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
