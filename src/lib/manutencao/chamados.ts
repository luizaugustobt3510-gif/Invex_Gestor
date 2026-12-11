// Regras dos chamados de manutenção e do PMOC (climatização).

export type TicketStatus = 'novo' | 'aceito' | 'em_atendimento' | 'pendente_retorno' | 'concluido' | 'recusado';
export type TicketAction = 'aceitar' | 'recusar' | 'iniciar' | 'pendente_retorno' | 'agendar_retorno' | 'concluir' | 'arquivar' | 'desarquivar';

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  novo: 'Novo',
  aceito: 'Aceito',
  em_atendimento: 'Em atendimento',
  pendente_retorno: 'Pendente retorno',
  concluido: 'Concluído',
  recusado: 'Recusado',
};

export const TICKET_ACTION_LABEL: Record<TicketAction, string> = {
  aceitar: 'Aceitar',
  recusar: 'Recusar',
  iniciar: 'Iniciar atendimento',
  pendente_retorno: 'Pendente retorno',
  agendar_retorno: 'Agendar retorno',
  concluir: 'Concluir',
  arquivar: 'Arquivar',
  desarquivar: 'Desarquivar',
};

export const VISITA_LABEL: Record<string, string> = {
  primeira_visita: 'Primeira visita',
  retorno: 'Retorno',
};

export const TICKET_STATUS_CLASS: Record<TicketStatus, string> = {
  novo: 'bg-destructive/10 text-destructive',
  aceito: 'maintenance-ticket-active bg-warning-light text-warning',
  em_atendimento: 'maintenance-ticket-active bg-warning-light text-warning',
  pendente_retorno: 'maintenance-ticket-active bg-warning-light text-warning',
  concluido: 'bg-success-light text-success',
  recusado: 'bg-destructive/10 text-destructive',
};
export const TICKET_CARD_CLASS: Record<TicketStatus, string> = {
  novo: 'border-destructive/40 bg-destructive/5',
  aceito: 'maintenance-ticket-active border-warning/40 bg-warning-light/50',
  em_atendimento: 'maintenance-ticket-active border-warning/40 bg-warning-light/50',
  pendente_retorno: 'maintenance-ticket-active border-warning/40 bg-warning-light/50',
  concluido: 'border-success/40 bg-success-light/50',
  recusado: 'border-destructive/40 bg-destructive/5',
};

/** Lista própria, sem opções padrão; linhas vazias e repetições são removidas. */
export function parseTicketOptions(text: string): string[] {
  const options = Array.from(new Set(text.split('\n').map(s => s.trim()).filter(Boolean)));
  if (options.length > 30) throw new Error('Cadastre no máximo 30 opções de chamado.');
  if (options.some(s => s.length < 2 || s.length > 120)) throw new Error('Cada opção deve ter entre 2 e 120 caracteres.');
  return options;
}

/** Ações disponíveis para um chamado conforme a situação atual. */
export function ticketActions(status: TicketStatus, arquivado: boolean): TicketAction[] {
  if (arquivado) return ['desarquivar'];
  switch (status) {
    case 'novo': return ['aceitar', 'recusar'];
    case 'aceito': return ['iniciar', 'pendente_retorno', 'concluir'];
    case 'em_atendimento': return ['pendente_retorno', 'concluir'];
    case 'pendente_retorno': return ['agendar_retorno', 'concluir'];
    case 'concluido':
    case 'recusado': return ['arquivar'];
    default: return [];
  }
}

export interface TicketActionInput {
  mensagem?: string;
  visitaEm?: string | null;
  tecnico?: string;
}

/** Campos que mudam no chamado ao aplicar uma ação. Lança erro quando falta informação obrigatória. */
export function applyTicketAction(action: TicketAction, input: TicketActionInput = {}, now = new Date()) {
  const mensagem = (input.mensagem || '').trim() || null;
  switch (action) {
    case 'aceitar':
      return { status: 'aceito', tipo_visita: 'primeira_visita', visita_em: input.visitaEm || null, tecnico_nome: (input.tecnico || '').trim() || null, resposta: mensagem };
    case 'recusar':
      if (!mensagem) throw new Error('Informe o motivo da recusa');
      return { status: 'recusado', resposta: mensagem };
    case 'iniciar':
      return { status: 'em_atendimento', resposta: mensagem };
    case 'pendente_retorno':
      if (!mensagem) throw new Error('Informe o que está pendente');
      return { status: 'pendente_retorno', resposta: mensagem };
    case 'agendar_retorno':
      return { status: 'aceito', tipo_visita: 'retorno', visita_em: input.visitaEm || null, resposta: mensagem };
    case 'concluir':
      return { status: 'concluido', resposta: mensagem, concluido_em: now.toISOString() };
    case 'arquivar':
      return { arquivado: true };
    case 'desarquivar':
      return { arquivado: false };
  }
}

// ── PMOC ──

export type ChecklistResult = 'ok' | 'nok' | 'na';
export interface ChecklistAnswer { item: string; resultado: ChecklistResult | null }

/** Lista padrão de verificação para climatização. */
export const PMOC_CHECKLIST_PADRAO = [
  'Limpeza dos filtros de ar',
  'Limpeza da serpentina e da bandeja',
  'Dreno desobstruído, sem vazamento',
  'Limpeza do gabinete e das grelhas',
  'Ventilador e motor sem ruído ou vibração',
  'Conexões elétricas e disjuntor',
  'Controle remoto / termostato funcionando',
  'Unidade externa (condensadora) limpa e fixada',
  'Isolamento térmico da tubulação',
  'Temperatura de insuflamento adequada',
];

/** Itens da lista de verificação da empresa atendida; vazio usa a lista padrão. */
export function checklistItems(custom: unknown): string[] {
  const list = Array.isArray(custom) ? custom.map(i => String(i ?? '').trim()).filter(Boolean) : [];
  return list.length > 0 ? list : PMOC_CHECKLIST_PADRAO;
}

export function checklistComplete(answers: ChecklistAnswer[]): boolean {
  return answers.length > 0 && answers.every(a => a.resultado !== null);
}

export function countNaoConformes(answers: ChecklistAnswer[] | null | undefined): number {
  return (answers || []).filter(a => a.resultado === 'nok').length;
}

/** Data (AAAA-MM-DD) do próximo PMOC a partir da execução e da periodicidade em dias. */
export function proximaData(executadoEm: Date, periodicidadeDias: number): string {
  const d = new Date(executadoEm.getFullYear(), executadoEm.getMonth(), executadoEm.getDate());
  d.setDate(d.getDate() + Math.max(1, Math.round(periodicidadeDias || 30)));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type PmocSituacao = 'nunca' | 'vencido' | 'em_dia';

/** Situação do PMOC da máquina: nunca feito, vencido (passou da próxima data) ou em dia. */
export function pmocSituacao(proxima: string | null | undefined, hoje = new Date()): PmocSituacao {
  if (!proxima) return 'nunca';
  const p = (n: number) => String(n).padStart(2, '0');
  const today = `${hoje.getFullYear()}-${p(hoje.getMonth() + 1)}-${p(hoje.getDate())}`;
  return proxima < today ? 'vencido' : 'em_dia';
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
/** Extrai o código da máquina de um QR lido (link completo ou só o código). */
export function parseMachineQr(text: string): string | null {
  const m = (text || '').match(UUID_RE);
  return m ? m[0].toLowerCase() : null;
}

/** Links compartilhados sempre usam o site público, nunca o endereço da prévia. */
export const MAINTENANCE_PUBLIC_ORIGIN = 'https://invexgestor.site';
export const machineQrUrl = (qrToken: string) => `${MAINTENANCE_PUBLIC_ORIGIN}/m/${encodeURIComponent(qrToken)}`;
export const portalUrl = (token: string) => `${MAINTENANCE_PUBLIC_ORIGIN}/chamados/${encodeURIComponent(token)}`;

export const escapeHtml = (str: unknown) =>
  String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
