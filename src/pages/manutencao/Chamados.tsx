import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useMaintClients, useMaintMachines, fmtDateTime, type MaintTicket } from '@/hooks/useManutencao';
import {
  applyTicketAction, ticketActions, TICKET_ACTION_LABEL, TICKET_STATUS_LABEL, VISITA_LABEL,
  type TicketAction, type TicketStatus, TICKET_STATUS_CLASS, TICKET_CARD_CLASS,
} from '@/lib/manutencao/chamados';
import { Archive, Bell, CalendarClock, ClipboardCheck, Clock, MapPin, User, Wrench } from 'lucide-react';

type Aba = 'novos' | 'andamento' | 'encerrados' | 'arquivados';
const ABAS: { key: Aba; label: string }[] = [
  { key: 'novos', label: 'Novos' },
  { key: 'andamento', label: 'Em andamento' },
  { key: 'encerrados', label: 'Encerrados' },
  { key: 'arquivados', label: 'Arquivados' },
];
const abaOf = (t: MaintTicket): Aba =>
  t.arquivado ? 'arquivados'
    : t.status === 'novo' ? 'novos'
      : t.status === 'concluido' || t.status === 'recusado' ? 'encerrados' : 'andamento';

const ACTION_VARIANT: Partial<Record<TicketAction, 'default' | 'outline' | 'destructive'>> = {
  aceitar: 'default', iniciar: 'default', concluir: 'default', agendar_retorno: 'default', recusar: 'destructive',
};
/** Ações que pedem informações antes de aplicar. */
const NEEDS_DIALOG: TicketAction[] = ['aceitar', 'recusar', 'pendente_retorno', 'agendar_retorno', 'concluir'];

const Chamados = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const aba = (params.get('aba') as Aba) || 'novos';
  const clientFilter = params.get('empresa') || 'todas';
  const { data: clients = [] } = useMaintClients();
  const { data: machines = [] } = useMaintMachines();
  const [acting, setActing] = useState<{ ticket: MaintTicket; action: TicketAction } | null>(null);
  const [form, setForm] = useState({ mensagem: '', visitaEm: '', tecnico: '' });
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState<MaintTicket | null>(null);

  const companyId = user?.companyId;
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['maint-tickets', companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase.from('maintenance_tickets').select('*')
        .eq('company_id', companyId!).order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      return data as MaintTicket[];
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ['maint-ticket-events', details?.id, details?.updated_at],
    enabled: !!details,
    queryFn: async () => {
      const { data } = await supabase.from('maintenance_ticket_events').select('id, status, mensagem, autor_nome, created_at')
        .eq('ticket_id', details!.id).order('created_at');
      return data || [];
    },
  });

  // Tempo real: chamados novos e mudanças aparecem sem recarregar.
  useEffect(() => {
    if (!companyId) return;
    const refresh = () => qc.invalidateQueries({ queryKey: ['maint-tickets', companyId] });
    const channel = supabase
      .channel(`maint-tickets-${companyId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'maintenance_tickets', filter: `company_id=eq.${companyId}` },
        (payload) => {
          const t = payload.new as MaintTicket;
          toast({ title: `Novo chamado #${t.codigo}`, description: `${t.solicitante_nome} — ${t.problema}` });
          refresh();
        })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'maintenance_tickets', filter: `company_id=eq.${companyId}` }, refresh)
      // Ao conectar (ou reconectar), busca de novo para não perder chamados que chegaram nesse intervalo.
      .subscribe((status) => { if (status === 'SUBSCRIBED') refresh(); });
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const setParam = (key: string, value: string, fallback: string) => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      if (value && value !== fallback) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  };

  const byClient = tickets.filter(t => clientFilter === 'todas' || t.client_id === clientFilter);
  const counts = ABAS.reduce((acc, a) => ({ ...acc, [a.key]: byClient.filter(t => abaOf(t) === a.key).length }), {} as Record<Aba, number>);
  const visible = byClient.filter(t => abaOf(t) === aba);
  const clientName = (id: string) => clients.find(c => c.id === id)?.nome || '—';
  const machineOf = (id: string | null) => machines.find(m => m.id === id);

  const run = async (ticket: MaintTicket, action: TicketAction, input = form) => {
    let changes: Record<string, unknown>;
    try {
      changes = applyTicketAction(action, {
        mensagem: input.mensagem,
        visitaEm: input.visitaEm ? new Date(input.visitaEm).toISOString() : null,
        tecnico: input.tecnico,
      });
    } catch (e) {
      toast({ title: (e as Error).message, variant: 'destructive' }); return;
    }
    setSaving(true);
    const { error } = await supabase.from('maintenance_tickets')
      .update({ ...changes, atualizado_por_nome: user?.nome || null }).eq('id', ticket.id);
    setSaving(false);
    if (error) { toast({ title: 'Não foi possível atualizar', description: error.message, variant: 'destructive' }); return; }
    toast({ title: `Chamado #${ticket.codigo}: ${TICKET_ACTION_LABEL[action].toLowerCase()}` });
    setActing(null);
    qc.invalidateQueries({ queryKey: ['maint-tickets', companyId] });
  };

  const start = (ticket: MaintTicket, action: TicketAction) => {
    const blank = { mensagem: '', visitaEm: '', tecnico: action === 'aceitar' ? (user?.nome || '') : '' };
    if (NEEDS_DIALOG.includes(action)) { setForm(blank); setActing({ ticket, action }); } else run(ticket, action, blank);
  };

  const needsMessage = acting?.action === 'recusar' || acting?.action === 'pendente_retorno';
  const asksVisit = acting?.action === 'aceitar' || acting?.action === 'agendar_retorno';

  return (
    <MainLayout>
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2"><Bell className="w-5 h-5" /> Chamados</h1>
            <p className="text-sm text-muted-foreground">Os chamados abertos pelo link das empresas chegam aqui na hora.</p>
          </div>
          <Select value={clientFilter} onValueChange={(v) => setParam('empresa', v, 'todas')}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as empresas</SelectItem>
              {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <Tabs value={aba} onValueChange={(v) => setParam('aba', v, 'novos')}>
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 h-auto w-full">
            {ABAS.map(a => (
              <TabsTrigger key={a.key} value={a.key} className="gap-1.5">
                {a.label}
                <span className="text-xs rounded-full bg-background/80 border px-1.5">{counts[a.key] || 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-muted-foreground">Vermelho: aguardando aceite · Amarelo: atendimento / retorno · Verde: concluído</p>
          <Button asChild variant="outline" size="sm"><Link to="/manutencao/empresas">Configurar opções de chamados</Link></Button>
        </div>

        {clients.length === 0 && !isLoading ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Cadastre uma empresa para gerar o link de chamados</p>
            <Button asChild><Link to="/manutencao/empresas">Ir para Empresas atendidas</Link></Button>
          </CardContent></Card>
        ) : isLoading ? (
          <p className="text-center text-muted-foreground py-10">Carregando...</p>
        ) : visible.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Nenhum chamado aqui.</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {visible.map(t => {
              const machine = machineOf(t.machine_id);
              const status = t.status as TicketStatus;
              return (
                <Card key={t.id} className={TICKET_CARD_CLASS[status]}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          <span className="font-mono text-muted-foreground mr-2">#{t.codigo}</span>{t.problema}
                        </p>
                        <p className="text-xs text-muted-foreground">{clientName(t.client_id)}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${TICKET_STATUS_CLASS[status]}`}>{TICKET_STATUS_LABEL[status]}</span>
                        {t.tipo_visita && <Badge variant="secondary">{VISITA_LABEL[t.tipo_visita]}</Badge>}
                      </div>
                    </div>
                    {t.descricao && <p className="text-sm break-words">{t.descricao}</p>}
                    <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                      <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {t.solicitante_nome} · {t.solicitante_setor}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Aberto em {fmtDateTime(t.created_at)}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />
                        {machine ? `${machine.tag} — ${machine.nome}${machine.local ? ` (${machine.local})` : ''}` : 'Máquina não informada'}</span>
                      {t.visita_em && <span className="flex items-center gap-1"><CalendarClock className="w-3.5 h-3.5" /> Visita: {fmtDateTime(t.visita_em)}</span>}
                      {t.tecnico_nome && <span className="flex items-center gap-1"><Wrench className="w-3.5 h-3.5" /> {t.tecnico_nome}</span>}
                    </div>
                    {t.resposta && <p className="text-sm rounded-md bg-muted/50 px-3 py-2 break-words">{t.resposta}</p>}
                    <div className="flex gap-2 flex-wrap">
                      {ticketActions(status, t.arquivado).map(a => (
                        <Button key={a} size="sm" variant={ACTION_VARIANT[a] || 'outline'} disabled={saving} onClick={() => start(t, a)}>
                          {a === 'arquivar' && <Archive className="w-3.5 h-3.5 mr-1" />}{TICKET_ACTION_LABEL[a]}
                        </Button>
                      ))}
                      {machine && !t.arquivado && (status === 'aceito' || status === 'em_atendimento') && (
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/manutencao/pmoc/preencher?maquina=${machine.id}&chamado=${t.id}`}><ClipboardCheck className="w-3.5 h-3.5 mr-1" /> Preencher PMOC</Link>
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setDetails(t)}>Linha do tempo</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!acting} onOpenChange={(o) => !o && setActing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{acting && TICKET_ACTION_LABEL[acting.action]} — #{acting?.ticket.codigo}</DialogTitle>
            <DialogDescription>
              {acting?.action === 'aceitar' ? 'O chamado entra como primeira visita. Quem abriu vê esta resposta no acompanhamento.'
                : 'Quem abriu o chamado vê este recado no acompanhamento.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {asksVisit && (
              <div><Label>Data e hora da visita</Label>
                <Input type="datetime-local" value={form.visitaEm} onChange={e => setForm({ ...form, visitaEm: e.target.value })} className="text-base" /></div>
            )}
            {acting?.action === 'aceitar' && (
              <div><Label>Técnico</Label>
                <Input value={form.tecnico} onChange={e => setForm({ ...form, tecnico: e.target.value })} maxLength={80} className="text-base" /></div>
            )}
            <div>
              <Label>{acting?.action === 'recusar' ? 'Motivo da recusa *' : acting?.action === 'pendente_retorno' ? 'O que está pendente *' : 'Recado (opcional)'}</Label>
              <Textarea rows={3} value={form.mensagem} onChange={e => setForm({ ...form, mensagem: e.target.value })} maxLength={500}
                placeholder={acting?.action === 'pendente_retorno' ? 'Ex.: aguardando peça' : ''} className="text-base" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActing(null)}>Cancelar</Button>
            <Button disabled={saving || (needsMessage && !form.mensagem.trim())} variant={acting?.action === 'recusar' ? 'destructive' : 'default'}
              onClick={() => acting && run(acting.ticket, acting.action)}>
              {saving ? 'Salvando...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!details} onOpenChange={(o) => !o && setDetails(null)}>
        <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Linha do tempo — #{details?.codigo}</DialogTitle>
            <DialogDescription>{details?.problema}</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {events.map(e => (
              <li key={e.id} className="border-l-2 border-primary pl-3">
                <p className="text-sm font-medium">{TICKET_STATUS_LABEL[e.status as TicketStatus] || e.status}</p>
                <p className="text-xs text-muted-foreground">{fmtDateTime(e.created_at)}{e.autor_nome ? ` · ${e.autor_nome}` : ''}</p>
                {e.mensagem && <p className="text-sm mt-1 break-words">{e.mensagem}</p>}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default Chamados;
