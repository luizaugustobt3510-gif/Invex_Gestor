import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { authSessionId, personalAppLoginPath, verifyPersonalSession } from './personalSession';

describe('one personal-app session per account', () => {
  it('scopes the rule to the three personal apps, not Gestor', () => {
    for (const app of ['fitness', 'rotina', 'financas']) {
      assert.equal(personalAppLoginPath(`/${app}/perfil`), app === 'fitness' ? '/fitness/login' : `/${app}/entrar`);
    }
    for (const path of ['/login', '/financeiro', '/fitness-extra']) assert.equal(personalAppLoginPath(path), null);
  });
  it('preserves the session identity on token renewal', () => {
    const token = (iat: number) => `header.${btoa(JSON.stringify({ session_id: 'same-session', iat }))}.signature`;
    assert.equal(authSessionId(token(1)), authSessionId(token(2)));
    assert.equal(authSessionId('invalid'), null);
  });
  it('claims only at entry, and only checks during ongoing use', async () => {
    const calls: string[] = [];
    const rpc = async (name: string) => { calls.push(name); return { data: true, error: null }; };
    assert.equal(await verifyPersonalSession(true, rpc), 'active');
    assert.equal(await verifyPersonalSession(false, rpc), 'active');
    assert.deepEqual(calls, ['personal_claim_session', 'personal_session_is_active']);
  });
  it('displaces the previous device when the server rejects its session', async () => {
    assert.equal(await verifyPersonalSession(false, async () => ({ data: false, error: null })), 'replaced');
  });
  it('does not report network failure as a second login', async () => {
    assert.equal(await verifyPersonalSession(false, async () => ({ data: null, error: new Error() })), 'unavailable');
  });
});