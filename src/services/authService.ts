/**
 * Supabase Auth (Email + Password) cho người dùng app và admin.
 * Chỉ dùng URL + anon key. Không nhúng service role hay GitHub PAT.
 */
import { Env } from '@/config/env';
import { storageGetJson, storageRemove, storageSetJson } from '@/services/storage';

const SESSION_KEY = 'lcd.auth.session';
const LEGACY_ADMIN_SESSION_KEY = 'lcd.admin.session';

export interface UserSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  email: string;
}

export interface SignUpResult {
  session: UserSession | null;
  needsEmailConfirm: boolean;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: { email?: string | null };
  session?: TokenResponse | null;
  error?: string;
  error_description?: string;
  msg?: string;
  message?: string;
}

function authHeaders(accessToken?: string): Record<string, string> {
  return {
    apikey: Env.supabaseAnonKey,
    Authorization: `Bearer ${accessToken || Env.supabaseAnonKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

export function normalizeEmail(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

export function isAuthConfigured(): boolean {
  return Boolean(Env.supabaseUrl && Env.supabaseAnonKey);
}

export function isAdminConfigured(): boolean {
  return Boolean(isAuthConfigured() && Env.adminEmail);
}

export function isAllowedAdminEmail(email: string | null | undefined): boolean {
  if (!Env.adminEmail) return false;
  return normalizeEmail(email) === Env.adminEmail;
}

function authError(payload: TokenResponse, fallback: string): string {
  return payload.error_description || payload.msg || payload.message || payload.error || fallback;
}

function sessionFromToken(payload: TokenResponse, fallbackEmail = ''): UserSession | null {
  const source = payload.access_token ? payload : payload.session;
  if (!source?.access_token || !source.refresh_token) return null;
  const expiresAt =
    typeof source.expires_at === 'number'
      ? source.expires_at * 1000
      : Date.now() + (source.expires_in ?? 3600) * 1000;
  return {
    accessToken: source.access_token,
    refreshToken: source.refresh_token,
    expiresAt,
    email: normalizeEmail(source.user?.email) || normalizeEmail(payload.user?.email) || normalizeEmail(fallbackEmail),
  };
}

async function persistSession(session: UserSession | null): Promise<void> {
  if (!session) {
    await storageRemove(SESSION_KEY);
    await storageRemove(LEGACY_ADMIN_SESSION_KEY);
    return;
  }
  await storageSetJson(SESSION_KEY, session);
}

async function readStoredSession(): Promise<UserSession | null> {
  const stored = await storageGetJson<UserSession>(SESSION_KEY);
  if (stored?.accessToken && stored.refreshToken) return stored;
  const legacy = await storageGetJson<UserSession>(LEGACY_ADMIN_SESSION_KEY);
  if (legacy?.accessToken && legacy.refreshToken) return legacy;
  return null;
}

async function fetchAuthUser(accessToken: string): Promise<string | null> {
  if (!Env.supabaseUrl) return null;
  const response = await fetch(`${Env.supabaseUrl}/auth/v1/user`, {
    headers: authHeaders(accessToken),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { email?: string | null };
  return normalizeEmail(payload.email) || null;
}

async function refreshSession(session: UserSession): Promise<UserSession | null> {
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return null;
  const response = await fetch(`${Env.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok) return null;
  return sessionFromToken(payload, session.email);
}

export async function restoreUserSession(): Promise<UserSession | null> {
  const stored = await readStoredSession();
  if (!stored) return null;

  let session = stored;
  if (session.expiresAt - Date.now() < 60_000) {
    const refreshed = await refreshSession(session);
    if (!refreshed) {
      await persistSession(null);
      return null;
    }
    session = refreshed;
  }

  const email = (await fetchAuthUser(session.accessToken)) || session.email;
  if (!email) {
    await persistSession(null);
    return null;
  }

  const next = { ...session, email };
  await persistSession(next);
  return next;
}

export async function signInUser(email: string, password: string): Promise<UserSession> {
  if (!isAuthConfigured()) {
    throw new Error('Chưa cấu hình Supabase URL / anon key.');
  }
  const response = await fetch(`${Env.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok) {
    throw new Error(authError(payload, 'Đăng nhập thất bại.'));
  }
  const session = sessionFromToken(payload, email);
  if (!session) throw new Error('Supabase không trả phiên đăng nhập.');
  const verifiedEmail = (await fetchAuthUser(session.accessToken)) || session.email;
  const next = { ...session, email: verifiedEmail };
  await persistSession(next);
  return next;
}

export async function signUpUser(email: string, password: string): Promise<SignUpResult> {
  if (!isAuthConfigured()) {
    throw new Error('Chưa cấu hình Supabase URL / anon key.');
  }
  const response = await fetch(`${Env.supabaseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok) {
    throw new Error(authError(payload, 'Đăng ký thất bại.'));
  }
  const session = sessionFromToken(payload, email);
  if (!session) {
    return { session: null, needsEmailConfirm: true };
  }
  const verifiedEmail = (await fetchAuthUser(session.accessToken)) || session.email;
  const next = { ...session, email: verifiedEmail };
  await persistSession(next);
  return { session: next, needsEmailConfirm: false };
}

export async function signOutUser(): Promise<void> {
  const stored = await readStoredSession();
  if (stored?.accessToken && Env.supabaseUrl && Env.supabaseAnonKey) {
    try {
      await fetch(`${Env.supabaseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(stored.accessToken),
      });
    } catch {
      // Vẫn xóa phiên cục bộ nếu mạng lỗi.
    }
  }
  await persistSession(null);
}
