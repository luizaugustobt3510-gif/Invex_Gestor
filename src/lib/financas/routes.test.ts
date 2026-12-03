import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  FINANCAS_APP_PATH,
  FINANCAS_LOGIN_PATH,
  FINANCAS_LEGACY_APP_PATH,
  FINANCAS_LEGACY_LOGIN_PATH,
} from './routes';

describe('Invex Finanças — produto independente', () => {
  it('usa endereço próprio, fora do módulo Financeiro do Gestor', () => {
    assert.equal(FINANCAS_APP_PATH, '/financas');
    assert.equal(FINANCAS_LOGIN_PATH, '/financas/entrar');
    assert.ok(!FINANCAS_APP_PATH.startsWith('/financeiro'));
    assert.ok(!FINANCAS_LOGIN_PATH.startsWith('/financeiro'));
  });

  it('mantém os endereços antigos para redirecionar sem quebrar acessos existentes', () => {
    assert.equal(FINANCAS_LEGACY_APP_PATH, '/financeiro/pessoal');
    assert.equal(FINANCAS_LEGACY_LOGIN_PATH, '/financeiro/pessoal/entrar');
  });
});
