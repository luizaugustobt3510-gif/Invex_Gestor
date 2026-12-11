// Alertas de chamados e PMOC mostrados nos painéis (Manutenção e painel da empresa).
import { pmocSituacao } from './chamados';

export interface AlertTicket { status: string; arquivado: boolean; created_at: string; visita_em: string | null; client_id: string }
export interface AlertMachine { id: string; client_id: string; ativo: boolean }
export interface AlertPmoc { machine_id: string; client_id: string; executado_em: string; proxima_data: string | null; signature_id: string | null }

export interface ManutencaoAlert {
  key: 'chamados_novos' | 'retorno_pendente' | 'visitas_atrasadas' | 'visitas_hoje' | 'pmoc_vencido' | 'pmoc_nunca' | 'pmoc_a_vencer' | 'pmoc_sem_assinatura';
  severity: 'danger' | 'warning' | 'info';
  message: string;
  suggestion?: string;
  path: string;
}

export interface ManutencaoResumo {
  chamadosNovos: number;
  chamadosAbertos: number;
  pendentesRetorno: number;
  visitasHoje: number;
  visitasAtrasadas: number;
  pmocVencidos: number;
  pmocNuncaFeitos: number;
  pmocAVencer: number;
  pmocSemAssinatura: number;
}

/** Dias de antecedência para avisar que o PMOC de uma máquina vai vencer. */
export const PMOC_AVISO_DIAS = 7;
const OPEN_STATUS = ['novo', 'aceito', 'em_atendimento', 'pendente_retorno'];

const p2 = (n: number) => String(n).padStart(2, '0');
export const localDate = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Próxima data de PMOC de cada máquina, pelo registro mais recente. */
export function ultimaProximaData(records: AlertPmoc[]): Map<string, string | null> {
  const last = new Map<string, AlertPmoc>();
  for (const r of records) {
    const cur = last.get(r.machine_id);
    if (!cur || r.executado_em > cur.executado_em) last.set(r.machine_id, r);
  }
  return new Map([...last].map(([id, r]) => [id, r.proxima_data]));
}

/** Link da tela de PMOC; já abre na empresa atendida quando o alerta é de uma só. */
function pmocPath(clientIds: string[]): string {
  const unique = [...new Set(clientIds)];
  return unique.length === 1 ? `/manutencao/pmoc?empresa=${unique[0]}` : '/manutencao/pmoc';
}

export function buildManutencaoAlerts(
  data: { tickets: AlertTicket[]; machines: AlertMachine[]; records: AlertPmoc[] },
  now = new Date(),
): { alerts: ManutencaoAlert[]; resumo: ManutencaoResumo } {
  const today = localDate(now);
  const limite = localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + PMOC_AVISO_DIAS));
  const alerts: ManutencaoAlert[] = [];

  // ── Chamados ──
  const abertos = data.tickets.filter(t => !t.arquivado && OPEN_STATUS.includes(t.status));
  const novos = abertos.filter(t => t.status === 'novo');
  const retorno = abertos.filter(t => t.status === 'pendente_retorno');
  const agendados = abertos.filter(t => t.status === 'aceito' && t.visita_em);
  const visitasHoje = agendados.filter(t => localDate(new Date(t.visita_em!)) === today);
  const visitasAtrasadas = agendados.filter(t => localDate(new Date(t.visita_em!)) < today);

  if (novos.length > 0) {
    const maisAntigo = Math.min(...novos.map(t => new Date(t.created_at).getTime()));
    const horas = Math.floor((now.getTime() - maisAntigo) / 3600000);
    const espera = horas >= 48 ? ` — o mais antigo há ${Math.floor(horas / 24)} dias` : horas >= 2 ? ` — o mais antigo há ${horas}h` : '';
    alerts.push({
      key: 'chamados_novos', severity: 'danger',
      message: `${pl(novos.length, 'chamado novo', 'chamados novos')} aguardando resposta${espera}`,
      suggestion: 'Aceite ou recuse para quem abriu saber o andamento.',
      path: '/manutencao/chamados',
    });
  }
  if (visitasAtrasadas.length > 0) {
    alerts.push({
      key: 'visitas_atrasadas', severity: 'warning',
      message: `${pl(visitasAtrasadas.length, 'visita agendada passou', 'visitas agendadas passaram')} da data`,
      suggestion: 'Inicie o atendimento, conclua ou marque como pendente retorno.',
      path: '/manutencao/chamados?aba=andamento',
    });
  }
  if (retorno.length > 0) {
    alerts.push({
      key: 'retorno_pendente', severity: 'warning',
      message: `${pl(retorno.length, 'chamado com retorno pendente', 'chamados com retorno pendente')}`,
      suggestion: 'Agende a data do retorno.',
      path: '/manutencao/chamados?aba=andamento',
    });
  }
  if (visitasHoje.length > 0) {
    alerts.push({
      key: 'visitas_hoje', severity: 'info',
      message: `${pl(visitasHoje.length, 'visita agendada', 'visitas agendadas')} para hoje`,
      path: '/manutencao/chamados?aba=andamento',
    });
  }

  // ── PMOC ──
  const ultima = ultimaProximaData(data.records);
  const ativas = data.machines.filter(m => m.ativo);
  const vencidas = ativas.filter(m => pmocSituacao(ultima.get(m.id), now) === 'vencido');
  const nunca = ativas.filter(m => pmocSituacao(ultima.get(m.id), now) === 'nunca');
  const aVencer = ativas.filter(m => {
    const prox = ultima.get(m.id);
    return !!prox && prox >= today && prox <= limite;
  });
  const semAssinatura = data.records.filter(r => !r.signature_id);

  if (vencidas.length > 0) {
    alerts.push({
      key: 'pmoc_vencido', severity: 'danger',
      message: `${pl(vencidas.length, 'máquina', 'máquinas')} com PMOC vencido`,
      suggestion: 'Escaneie a etiqueta da máquina para preencher o PMOC.',
      path: pmocPath(vencidas.map(m => m.client_id)),
    });
  }
  if (aVencer.length > 0) {
    alerts.push({
      key: 'pmoc_a_vencer', severity: 'warning',
      message: `${pl(aVencer.length, 'máquina', 'máquinas')} com PMOC vencendo nos próximos ${PMOC_AVISO_DIAS} dias`,
      path: pmocPath(aVencer.map(m => m.client_id)),
    });
  }
  if (nunca.length > 0) {
    alerts.push({
      key: 'pmoc_nunca', severity: 'warning',
      message: `${pl(nunca.length, 'máquina ainda sem', 'máquinas ainda sem')} nenhum PMOC`,
      path: pmocPath(nunca.map(m => m.client_id)),
    });
  }
  if (semAssinatura.length > 0) {
    alerts.push({
      key: 'pmoc_sem_assinatura', severity: 'warning',
      message: `${pl(semAssinatura.length, 'PMOC aguardando', 'PMOCs aguardando')} assinatura do cliente`,
      suggestion: 'Dá para assinar todos de uma vez.',
      path: pmocPath(semAssinatura.map(r => r.client_id)),
    });
  }

  return {
    alerts,
    resumo: {
      chamadosNovos: novos.length,
      chamadosAbertos: abertos.length,
      pendentesRetorno: retorno.length,
      visitasHoje: visitasHoje.length,
      visitasAtrasadas: visitasAtrasadas.length,
      pmocVencidos: vencidas.length,
      pmocNuncaFeitos: nunca.length,
      pmocAVencer: aVencer.length,
      pmocSemAssinatura: semAssinatura.length,
    },
  };
}
