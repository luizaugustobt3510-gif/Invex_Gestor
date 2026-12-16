import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { inactivityTimeoutFor } from './sessionInactivity';

describe('session inactivity policy', () => {
  it('logs out company roles in Gestor, including administrators, after exactly two hours', () => {
    for (const role of ['superadm', 'admin', 'usuario almox', 'solicitante', 'logistica', 'rh', 'financeiro', 'visualizador', 'manutencao', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']) {
      assert.equal(inactivityTimeoutFor({ role, companyId: 'other-company' }), 7_200_000);
    }
  });

  it('exempts Invex Fitness users from inactivity logout', () => {
    assert.equal(inactivityTimeoutFor({ role: 'fitness', companyId: null }), null);
    assert.equal(inactivityTimeoutFor({ role: 'enfermeiro', companyId: 'f54ebd25-21cc-43e8-888f-ffbbed1d4b7f' }), null);
  });

  for (const app of ['fitness', 'rotina', 'financas']) {
    it(`keeps the login while using ${app}, including company accounts`, () => {
      for (const path of [`/${app}`, `/${app}/perfil`]) {
        assert.equal(inactivityTimeoutFor({ role: 'admin', companyId: 'company', hasGestorRole: true }, path), null);
      }
    });
  }

  it('keeps personal accounts logged in when reopening the browser at a login page', () => {
    assert.equal(inactivityTimeoutFor({ role: 'solicitante', companyId: null, hasGestorRole: false }, '/login'), null);
  });

  it('restores the Gestor idle rule when a company account leaves a personal app', () => {
    const user = { role: 'admin', companyId: 'company', hasGestorRole: true };
    assert.equal(inactivityTimeoutFor(user, '/financas'), null);
    assert.equal(inactivityTimeoutFor(user, '/financeiro'), 7_200_000);
    assert.equal(inactivityTimeoutFor(user, '/financas-extra'), 7_200_000);
  });
});