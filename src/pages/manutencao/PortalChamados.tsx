import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { InvexLogo } from '@/components/InvexLogo';
import { parseMachineQr, PROBLEMAS_COMUNS, TICKET_STATUS_LABEL, VISITA_LABEL, type TicketStatus } from '@/lib/manutencao/chamados';
import { CheckCircle2, ClipboardCheck, Loader2, Plus, ShieldX } from 'lucide-react';

interface PortalMachine { id: string; tag: string; nome: string; local: string }
interface PortalInfo { cliente: string; prestadora: string; maquina: PortalMachine | null; maquinas: PortalMachine[] }
interface PortalTicket {
  codigo: number; status: TicketStatus; arquivado: boolean; problema: string; tipo_visita: string | null; visita_em: string | null;
  tecnico: string | null; criado_em: string; maquina: string | null;
  eventos: { status: TicketStatus; mensagem: string | null; em: string }[];
}

const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const STATUS_HINT: Record<TicketStatus, string> = {
  novo: 'Recebido. Aguardando a equipe de manutenção.',
  aceito: 'Aceito pela equipe.',
  em_atendimento: 'O técnico está atendendo.',
  pendente_retorno: 'O técnico vai retornar.',
  concluido: 'Serviço concluído.',
  recusado: 'O chamado não foi aceito.',
};
const STATUS_CLS: Record<TicketStatus, string> = {
  novo: 'bg-warning-light text-warning', aceito: 'bg-primary/10 text-primary', em_atendimento: 'bg-primary/10 text-primary',
  pendente_retorno: 'bg-warning-light text-warning', concluido: 'bg-success-light text-success', recusado: 'bg-destructive/10 text-destructive',
};

/** Chamados sem login: aberto pelo link da empresa (/chamados/:token) ou pelo QR da máquina (/m/:qr). */
export default function PortalChamados() {
  const { token, qr: qrParam } = useParams<{ token?: string; qr?: string }>();
  const qr = qrParam ? parseMachineQr(qrParam) : null;
  const scope = qr ? `qr:${qr}` : `link:${token || ''}`;
  const storageKey = `invex:chamados:${scope}`;
  const qc = useQueryClient();

  const [who, setWho] = useState(() => {
    try { return JSON.parse(localStorage.getItem('invex:chamados:quem') || '') as { nome: string; setor: string }; }
    catch { return { nome: '', setor: '' }; }
  });
  const [trackings, setTrackings] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]') as string[]; } catch { return []; }
  });
  const [showForm, setShowForm] = useState(trackings.length === 0);
  const [machineId, setMachineId] = useState('');
  const [problema, setProblema] = useState('');
  const [descricao, setDescricao] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [isStaff, setIsStaff] = useState(false);

  const { data: info, isLoading } = useQuery({
    queryKey: ['portal-info', scope],
    enabled: !!(qr || token),
    queryFn: async () => {
      const { data } = await supabase.rpc('maintenance_portal_info', qr ? { _qr: qr } : { _token: token });
      return (data as unknown as PortalInfo) || null;
    },
  });

  // Acompanhamento: confere a situação a cada 10 segundos enquanto a tela está aberta.
  const { data: tickets = [] } = useQuery({
    queryKey: ['portal-tickets', scope, trackings],
    enabled: trackings.length > 0,
    refetchInterval: 10000,
    queryFn: async () => {
      const rows = await Promise.all(trackings.map(async tr => {
        const { data } = await supabase.rpc('maintenance_portal_ticket', { _tracking: tr });
        return data as unknown as PortalTicket | null;
      }));
      return rows.filter(Boolean) as PortalTicket[];
    },
  });

  // Técnico logado que lê o QR ganha o atalho para preencher o PMOC.
  useEffect(() => {
    if (!qr) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: m } = await supabase.from('maintenance_machines').select('id').eq('qr_token', qr).maybeSingle();
      setIsStaff(!!m);
    });
  }, [qr]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (who.nome.trim().length < 2 || !who.setor.trim()) { setError('Informe seu nome e setor.'); return; }
    if (!problema) { setError('Escolha o problema.'); return; }
    if (problema === 'Outro' && !descricao.trim()) { setError('Descreva o problema.'); return; }
    setSending(true);
    const { data, error: err } = await supabase.rpc('maintenance_portal_open_ticket', {
      _token: qr ? null : token, _qr: qr, _nome: who.nome, _setor: who.setor,
      _machine_id: !qr && machineId && machineId !== 'nenhuma' ? machineId : null,
      _problema: problema, _descricao: descricao,
    } as never);
    setSending(false);
    const result = data as unknown as { codigo: number; tracking: string } | null;
    if (err || !result?.tracking) { setError(err?.message || 'Não foi possível abrir o chamado. Tente de novo.'); return; }
    const next = [result.tracking, ...trackings].slice(0, 20);
    setTrackings(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
    localStorage.setItem('invex:chamados:quem', JSON.stringify({ nome: who.nome.trim(), setor: who.setor.trim() }));
    setProblema(''); setDescricao(''); setMachineId('');
    setShowForm(false);
    qc.invalidateQueries({ queryKey: ['portal-tickets', scope] });
  };

  return (
    <main className="min-h-dvh bg-background flex flex-col items-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex justify-center pt-2"><InvexLogo size="sm" /></div>

        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : !info ? (
          <Card><CardContent className="py-10 text-center space-y-2">
            <ShieldX className="w-10 h-10 mx-auto text-destructive" />
            <p className="font-semibold">Link inválido ou desativado</p>
            <p className="text-sm text-muted-foreground">Peça um novo link para a equipe de manutenção.</p>
          </CardContent></Card>
        ) : (
          <>
            <div className="text-center">
              <h1 className="text-lg font-semibold">Chamados de manutenção</h1>
              <p className="text-sm text-muted-foreground">{info.cliente}</p>
            </div>

            {info.maquina && (
              <Card><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Máquina</p>
                <p className="font-mono font-semibold">{info.maquina.tag}</p>
                <p className="text-sm">{info.maquina.nome}</p>
                {info.maquina.local && <p className="text-xs text-muted-foreground">{info.maquina.local}</p>}
                {isStaff && (
                  <Button asChild className="w-full mt-3">
                    <Link to={`/manutencao/pmoc/preencher?qr=${qr}`}><ClipboardCheck className="w-4 h-4 mr-1" /> Sou técnico: preencher PMOC</Link>
                  </Button>
                )}
              </CardContent></Card>
            )}

            {tickets.map(t => (
              <Card key={t.codigo}><CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold"><span className="font-mono text-muted-foreground mr-1">#{t.codigo}</span>{t.problema}</p>
                    {t.maquina && <p className="text-xs text-muted-foreground truncate">{t.maquina}</p>}
                  </div>
                  <span className={`text-xs font-medium rounded-full px-2 py-0.5 shrink-0 ${STATUS_CLS[t.status]}`}>{TICKET_STATUS_LABEL[t.status]}</span>
                </div>
                <p className="text-sm">
                  {STATUS_HINT[t.status]}
                  {t.status === 'aceito' && t.tipo_visita ? ` ${VISITA_LABEL[t.tipo_visita]}` : ''}
                  {t.status === 'aceito' && t.visita_em ? ` em ${fmt(t.visita_em)}.` : ''}
                  {t.tecnico && t.status !== 'novo' ? ` Técnico: ${t.tecnico}.` : ''}
                </p>
                <ol className="space-y-2">
                  {t.eventos.map((e, i) => (
                    <li key={i} className="border-l-2 border-primary/50 pl-3">
                      <p className="text-xs"><span className="font-medium">{TICKET_STATUS_LABEL[e.status] || e.status}</span>
                        <span className="text-muted-foreground"> · {fmt(e.em)}</span></p>
                      {e.mensagem && <p className="text-sm break-words">{e.mensagem}</p>}
                    </li>
                  ))}
                </ol>
              </CardContent></Card>
            ))}

            {tickets.length > 0 && (
              <p className="text-xs text-center text-muted-foreground flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Esta tela se atualiza sozinha. Volte pelo mesmo link neste aparelho para acompanhar.
              </p>
            )}

            {!showForm ? (
              <Button className="w-full h-12" onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Abrir novo chamado</Button>
            ) : (
              <Card><CardContent className="p-4">
                <form onSubmit={submit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label htmlFor="pc-nome">Seu nome</Label>
                      <Input id="pc-nome" value={who.nome} onChange={e => setWho({ ...who, nome: e.target.value })} maxLength={80} autoComplete="name" className="text-base" /></div>
                    <div><Label htmlFor="pc-setor">Setor</Label>
                      <Input id="pc-setor" value={who.setor} onChange={e => setWho({ ...who, setor: e.target.value })} maxLength={80} className="text-base" /></div>
                  </div>
                  {!info.maquina && info.maquinas.length > 0 && (
                    <div><Label>Qual máquina?</Label>
                      <Select value={machineId} onValueChange={setMachineId}>
                        <SelectTrigger className="text-base"><SelectValue placeholder="Escolha (opcional)" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nenhuma">Não sei / não está na lista</SelectItem>
                          {info.maquinas.map(m => (
                            <SelectItem key={m.id} value={m.id}>{m.tag} — {m.nome}{m.local ? ` (${m.local})` : ''}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select></div>
                  )}
                  <div>
                    <Label>O que está acontecendo?</Label>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      {PROBLEMAS_COMUNS.map(p => (
                        <button key={p} type="button" aria-pressed={problema === p} onClick={() => setProblema(p)}
                          className={`min-h-11 rounded-md border px-2 text-sm transition-colors ${problema === p ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'}`}>
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div><Label htmlFor="pc-desc">Detalhes {problema === 'Outro' ? '' : '(opcional)'}</Label>
                    <Textarea id="pc-desc" rows={3} value={descricao} onChange={e => setDescricao(e.target.value)} maxLength={1000} className="text-base" /></div>
                  {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
                  <Button type="submit" className="w-full h-12 text-base" disabled={sending}>{sending ? 'Enviando...' : 'Abrir chamado'}</Button>
                  {trackings.length > 0 && <Button type="button" variant="ghost" className="w-full" onClick={() => setShowForm(false)}>Cancelar</Button>}
                </form>
              </CardContent></Card>
            )}
            <p className="text-xs text-center text-muted-foreground">Atendimento: {info.prestadora}</p>
          </>
        )}
      </div>
    </main>
  );
}
