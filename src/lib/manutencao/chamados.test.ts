import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  applyTicketAction, checklistComplete, checklistItems, parseMachineQr, pmocSituacao,
  PMOC_CHECKLIST_PADRAO, proximaData, ticketActions, portalUrl, machineQrUrl, parseTicketOptions,
} from './chamados';

describe('chamados de manutenção', () => {
  it('não impõe opções padrão quando nenhuma foi cadastrada', () => {
    assert.deepEqual(parseTicketOptions('  \n '), []);
  });
  it('mantém apenas as opções próprias sem linhas vazias ou repetições', () => {
    assert.deepEqual(parseTicketOptions(' Inspeção \n\nLimpeza\nInspeção'), ['Inspeção', 'Limpeza']);
  });
  it('limita as opções a 30 e cada nome a 2 até 120 caracteres', () => {
    assert.throws(() => parseTicketOptions('a'));
    assert.throws(() => parseTicketOptions('x'.repeat(121)));
    assert.throws(() => parseTicketOptions(Array.from({ length: 31 }, (_, i) => `Opção ${i}`).join('\n')));
    assert.equal(parseTicketOptions('x'.repeat(120)).length, 1);
  });
  it('link da empresa usa o domínio próprio e preserva seu código fixo', () => {
    assert.equal(portalUrl('abc123'), 'https://invexgestor.site/chamados/abc123');
  });

  it('QR da máquina usa o mesmo domínio próprio', () => {
    const token = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
    assert.equal(machineQrUrl(token), `https://invexgestor.site/m/${token}`);
    assert.equal(parseMachineQr(machineQrUrl(token)), token);
  });

  it('chamado novo só pode ser aceito ou recusado', () => {
    assert.deepEqual(ticketActions('novo', false), ['aceitar', 'recusar']);
  });

  it('aceitar marca como primeira visita', () => {
    const r = applyTicketAction('aceitar', { tecnico: ' João ' });
    assert.equal(r.status, 'aceito');
    assert.equal(r.tipo_visita, 'primeira_visita');
    assert.equal(r.tecnico_nome, 'João');
  });

  it('recusar e pendente retorno exigem um recado', () => {
    assert.throws(() => applyTicketAction('recusar', { mensagem: '  ' }));
    assert.throws(() => applyTicketAction('pendente_retorno', {}));
    assert.equal(applyTicketAction('pendente_retorno', { mensagem: 'Aguardando peça' }).status, 'pendente_retorno');
  });

  it('agendar retorno volta para aceito como visita de retorno', () => {
    assert.deepEqual(ticketActions('pendente_retorno', false), ['agendar_retorno', 'concluir']);
    const r = applyTicketAction('agendar_retorno', { visitaEm: '2026-12-20T13:00:00.000Z' });
    assert.equal(r.status, 'aceito');
    assert.equal(r.tipo_visita, 'retorno');
  });

  it('só chamado concluído ou recusado pode ser arquivado; arquivado só desarquiva', () => {
    assert.deepEqual(ticketActions('concluido', false), ['arquivar']);
    assert.deepEqual(ticketActions('recusado', false), ['arquivar']);
    assert.ok(!ticketActions('em_atendimento', false).includes('arquivar'));
    assert.deepEqual(ticketActions('concluido', true), ['desarquivar']);
  });
});

describe('PMOC', () => {
  it('usa a lista padrão quando a empresa não tem lista própria', () => {
    assert.deepEqual(checklistItems(null), PMOC_CHECKLIST_PADRAO);
    assert.deepEqual(checklistItems(['  ', '']), PMOC_CHECKLIST_PADRAO);
    assert.deepEqual(checklistItems(['Filtro', ' Dreno ']), ['Filtro', 'Dreno']);
  });

  it('só está completo quando todos os itens foram respondidos', () => {
    assert.equal(checklistComplete([{ item: 'a', resultado: 'ok' }, { item: 'b', resultado: null }]), false);
    assert.equal(checklistComplete([{ item: 'a', resultado: 'ok' }, { item: 'b', resultado: 'na' }]), true);
  });

  it('próxima data soma a periodicidade', () => {
    assert.equal(proximaData(new Date(2026, 11, 11), 30), '2027-01-10');
  });

  it('máquina passa a vencida depois da próxima data', () => {
    const hoje = new Date(2026, 11, 11);
    assert.equal(pmocSituacao(null, hoje), 'nunca');
    assert.equal(pmocSituacao('2026-12-10', hoje), 'vencido');
    assert.equal(pmocSituacao('2026-12-11', hoje), 'em_dia');
  });

  it('lê o código da máquina a partir do link do QR', () => {
    const id = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b';
    assert.equal(parseMachineQr(`https://app.exemplo.com/m/${id}`), id);
    assert.equal(parseMachineQr(id.toUpperCase()), id);
    assert.equal(parseMachineQr('ABC-123'), null);
  });
});
