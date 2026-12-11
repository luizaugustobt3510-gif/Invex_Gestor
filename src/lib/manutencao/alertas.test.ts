import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { buildManutencaoAlerts, type AlertMachine, type AlertPmoc, type AlertTicket } from './alertas';

const NOW = new Date(2026, 11, 11, 13, 0, 0); // 11/12/2026 13h
const ticket = (o: Partial<AlertTicket>): AlertTicket => ({
  status: 'novo', arquivado: false, created_at: new Date(2026, 11, 11, 12, 30).toISOString(), visita_em: null, client_id: 'c1', ...o,
});
const machine = (id: string, o: Partial<AlertMachine> = {}): AlertMachine => ({ id, client_id: 'c1', ativo: true, ...o });
const pmoc = (machine_id: string, proxima_data: string | null, o: Partial<AlertPmoc> = {}): AlertPmoc => ({
  machine_id, client_id: 'c1', executado_em: '2026-11-01T10:00:00.000Z', proxima_data, signature_id: 's1', ...o,
});
const run = (d: { tickets?: AlertTicket[]; machines?: AlertMachine[]; records?: AlertPmoc[] }) =>
  buildManutencaoAlerts({ tickets: d.tickets || [], machines: d.machines || [], records: d.records || [] }, NOW);
const keys = (r: ReturnType<typeof run>) => r.alerts.map(a => a.key);

describe('alertas de chamados e PMOC', () => {
  it('sem pendências não gera alerta', () => {
    const r = run({ machines: [machine('m1')], records: [pmoc('m1', '2027-03-01')] });
    assert.deepEqual(r.alerts, []);
  });

  it('chamado novo gera alerta crítico e informa a espera do mais antigo', () => {
    const r = run({ tickets: [ticket({}), ticket({ created_at: new Date(2026, 11, 11, 8, 0).toISOString() })] });
    assert.deepEqual(keys(r), ['chamados_novos']);
    assert.equal(r.alerts[0].severity, 'danger');
    assert.match(r.alerts[0].message, /^2 chamados novos aguardando resposta — o mais antigo há 5h$/);
    assert.equal(r.resumo.chamadosNovos, 2);
  });

  it('chamado arquivado, concluído ou recusado não conta', () => {
    const r = run({ tickets: [ticket({ arquivado: true }), ticket({ status: 'concluido' }), ticket({ status: 'recusado' })] });
    assert.deepEqual(r.alerts, []);
    assert.equal(r.resumo.chamadosAbertos, 0);
  });

  it('retorno pendente e visitas de hoje ou atrasadas geram alertas separados', () => {
    const r = run({ tickets: [
      ticket({ status: 'pendente_retorno' }),
      ticket({ status: 'aceito', visita_em: new Date(2026, 11, 11, 16, 0).toISOString() }),
      ticket({ status: 'aceito', visita_em: new Date(2026, 11, 9, 9, 0).toISOString() }),
      ticket({ status: 'aceito', visita_em: new Date(2026, 11, 20, 9, 0).toISOString() }),
    ] });
    assert.deepEqual(keys(r), ['visitas_atrasadas', 'retorno_pendente', 'visitas_hoje']);
    assert.equal(r.resumo.chamadosAbertos, 4);
  });

  it('PMOC usa o registro mais recente da máquina', () => {
    const r = run({
      machines: [machine('m1')],
      records: [
        pmoc('m1', '2026-10-01', { executado_em: '2026-09-01T10:00:00.000Z' }),
        pmoc('m1', '2027-02-01', { executado_em: '2026-12-01T10:00:00.000Z' }),
      ],
    });
    assert.equal(r.resumo.pmocVencidos, 0);
  });

  it('separa PMOC vencido, a vencer em 7 dias e máquina sem PMOC', () => {
    const r = run({
      machines: [machine('m1'), machine('m2'), machine('m3'), machine('m4'), machine('m5', { ativo: false })],
      records: [pmoc('m1', '2026-12-10'), pmoc('m2', '2026-12-18'), pmoc('m3', '2026-12-19')],
    });
    assert.deepEqual(keys(r), ['pmoc_vencido', 'pmoc_a_vencer', 'pmoc_nunca']);
    assert.equal(r.resumo.pmocVencidos, 1);
    assert.equal(r.resumo.pmocAVencer, 1);
    assert.equal(r.resumo.pmocNuncaFeitos, 1); // m4; m5 está inativa
  });

  it('PMOC sem assinatura avisa e abre direto na empresa quando é uma só', () => {
    const r = run({
      machines: [machine('m1')],
      records: [pmoc('m1', '2027-03-01', { signature_id: null, client_id: 'c9' })],
    });
    assert.deepEqual(keys(r), ['pmoc_sem_assinatura']);
    assert.equal(r.alerts[0].path, '/manutencao/pmoc?empresa=c9');
  });
});
