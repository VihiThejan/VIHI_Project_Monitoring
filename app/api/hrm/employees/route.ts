import { NextRequest, NextResponse } from 'next/server';
import { hrmEmployees } from '@/lib/hrm';

/**
 * Proxies the HRM backend employee directory using the HRM token captured at login.
 * Keeps the HRM token httpOnly server-side — the browser never sees it.
 */
export async function GET(req: NextRequest) {
  const hrmToken = req.cookies.get('hrm_token')?.value;
  if (!hrmToken) {
    return NextResponse.json(
      { employees: [], hrmConnected: false, message: 'Not signed in via HRM — employee directory unavailable. Sign in with HRM credentials to staff projects from HRM.' }
    );
  }
  try {
    const employees = await hrmEmployees(hrmToken);
    return NextResponse.json({
      employees: employees.map((e) => ({
        _id: e._id,
        name: e.name,
        email: e.email,
        department: e.department,
        position: e.position || e.designation,
        staffId: e.staffId,
        status: e.status,
        role: e.role,
      })),
      hrmConnected: true,
    });
  } catch (err) {
    return NextResponse.json(
      { employees: [], hrmConnected: false, message: err instanceof Error ? err.message : 'HRM backend unreachable' }
    );
  }
}
