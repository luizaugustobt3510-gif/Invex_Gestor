export function personalAppLoginPath(pathname: string): string | null {
  const app = ['fitness', 'rotina', 'financas'].find(
    name => pathname === `/${name}` || pathname.startsWith(`/${name}/`),
  );
  return app ? (app === 'fitness' ? '/fitness/login' : `/${app}/entrar`) : null;
}

/** Refreshing the access token must not be treated as a new device login. */
export function authSessionId(accessToken: string): string | null {
  try {
    const payload = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.session_id === 'string' ? payload.session_id : null;
  } catch { return null; }
}

export async function verifyPersonalSession(
  claim: boolean,
  rpc: (name: 'personal_claim_session' | 'personal_session_is_active') => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<'active' | 'replaced' | 'unavailable'> {
  try {
    const { data, error } = await rpc(claim ? 'personal_claim_session' : 'personal_session_is_active');
    if (error || typeof data !== 'boolean') return 'unavailable';
    return data ? 'active' : 'replaced';
  } catch { return 'unavailable'; }
}