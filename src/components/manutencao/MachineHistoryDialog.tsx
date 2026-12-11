import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { ClipboardCheck, Wrench } from 'lucide-react';
import { fmtDateTime, type MaintMachine } from '@/hooks/useManutencao';
import { countNaoConformes, TICKET_STATUS_LABEL, type ChecklistAnswer, type TicketStatus } from '@/lib/manutencao/chamados';

interface Props { machine: MaintMachine | null; onOpenChange: (o: boolean) => void }

interface Entry { id: string; quando: string; tipo: 'pmoc' | 'chamado'; titulo: string; detalhe: string; badge: string }

/** Linha do tempo da máquina: PMOCs feitos e chamados abertos. */
export function MachineHistoryDialog({ machine, onOpenChange }: Props) {
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['maint-machine-history', machine?.id],
    enabled: !!machine,
    queryFn: async () => {
      const [pmoc, tickets] = await Promise.all([
        supabase.from('pmoc_records').select('id, tipo, executado_em, tecnico_nome, checklist, observacoes, signature_id')
          .eq('machine_id', machine!.id).order('executado_em', { ascending: false }).limit(200),
        supabase.from('maintenance_tickets').select('id, codigo, status, problema, solicitante_nome, solicitante_setor, created_at')
          .eq('machine_id', machine!.id).order('created_at', { ascending: false }).limit(200),
      ]);
      const list: Entry[] = [
        ...(pmoc.data || []).map(r => {
          const nok = countNaoConformes(r.checklist as unknown as ChecklistAnswer[]);
          return {
            id: r.id, quando: r.executado_em, tipo: 'pmoc' as const,
            titulo: `PMOC ${r.tipo === 'corretiva' ? 'corretivo' : 'preventivo'} — ${r.tecnico_nome}`,
            detalhe: [nok > 0 ? `${nok} item(ns) não conforme(s)` : 'Tudo conforme', r.observacoes].filter(Boolean).join(' · '),
            badge: r.signature_id ? 'Assinado' : 'Sem assinatura',
          };
        }),
        ...(tickets.data || []).map(t => ({
          id: t.id, quando: t.created_at, tipo: 'chamado' as const,
          titulo: `Chamado #${t.codigo} — ${t.problema}`,
          detalhe: `${t.solicitante_nome} · ${t.solicitante_setor}`,
          badge: TICKET_STATUS_LABEL[t.status as TicketStatus] || t.status,
        })),
      ];
      return list.sort((a, b) => b.quando.localeCompare(a.quando));
    },
  });

  return (
    <Dialog open={!!machine} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Histórico — {machine?.tag}</DialogTitle>
          <DialogDescription>{machine?.nome}</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Carregando...</p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Nenhum PMOC ou chamado registrado para esta máquina.</p>
        ) : (
          <ol className="space-y-3">
            {entries.map(e => (
              <li key={`${e.tipo}-${e.id}`} className="flex gap-3 border rounded-lg p-3">
                <div className="mt-0.5 text-primary">
                  {e.tipo === 'pmoc' ? <ClipboardCheck className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{e.titulo}</p>
                    <Badge variant="secondary" className="shrink-0">{e.badge}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(e.quando)}</p>
                  {e.detalhe && <p className="text-sm mt-1 break-words">{e.detalhe}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
