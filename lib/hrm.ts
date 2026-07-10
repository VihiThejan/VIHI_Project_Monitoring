/**
 * Server-side client for the VIHI HRM backend (Express + MongoDB).
 * Used to authenticate users against the HRM and to pull the employee
 * directory for project staffing.
 */

const HRM_API_URL = (process.env.HRM_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export interface HrmEmployee {
  _id: string;
  name: string;
  email: string;
  department?: string;
  position?: string;
  designation?: string;
  staffId?: string;
  status?: string;
  role?: string;
  avatar?: string;
}

export interface HrmLoginResult {
  token: string;
  user: { id?: string; _id?: string; name: string; email: string; role?: string };
}

async function hrmFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetch(`${HRM_API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Authenticate against the HRM backend. Returns null on invalid credentials, throws if HRM is unreachable. */
export async function hrmLogin(email: string, password: string): Promise<HrmLoginResult | null> {
  const res = await hrmFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  // HRM responses may be { token, user } or { data: { token, user } }
  const payload = data?.data ?? data;
  if (!payload?.token) return null;
  return payload as HrmLoginResult;
}

/** Fetch the employee directory from the HRM backend using the caller's HRM token. */
export async function hrmEmployees(hrmToken: string): Promise<HrmEmployee[]> {
  const res = await hrmFetch('/employees?limit=200', {
    headers: { Authorization: `Bearer ${hrmToken}` },
  });
  if (!res.ok) {
    throw new Error(`HRM employees request failed with HTTP ${res.status}`);
  }
  const data = await res.json();
  const list = data?.data?.employees ?? data?.employees ?? data?.data ?? data;
  return Array.isArray(list) ? list : [];
}
