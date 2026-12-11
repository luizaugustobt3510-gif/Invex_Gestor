import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useMaintClients, useMaintMachines, usePmocRecords, fmtDate, fmtDateTime, type PmocRecord } from '@/hooks/useManutencao';
import { PmocSignDialog } from '@/components/manutencao/PmocSignDialog';
import { QrScanDialog } from '@/components/manutencao/QrScanDialog';
import { countNaoConformes, escapeHtml, parseMachineQr, pmocSituacao, type ChecklistAnswer } from '@/lib/manutencao/chamados';
import { AlertTriangle, CheckCircle2, ClipboardCheck, PenLine, Printer, QrCode } from 'lucide-react';

const RESULT_LABEL: Record<string, string> = { ok: 'Conforme', nok: 'Não conforme', na: 'N/A' };

const Pmoc = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const clientId = params.get('empresa') || '';
  const { data: clients = [] } = useMaintClients();
  const { data: machines = [] } = useMaintMachines();
  const { data: records = [], isLoading } = usePmocRecords();
  const [selected, setSelected] = useState<string[]>([]);
  const [signOpen, setSignOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const client = clients.find(c => c.id === clientId) || (clients.length === 1 ? clients[0] : undefined);
  const machineOf = (id: string) => machines.find(m => m.id === id);
  const clientRecords = useMemo(() => records.filter(r => client && r.client_id === client.id), [records, client]);
  const pendentes = clientRecords.filter(r => !r.signature_id);
  const clientMachines = machines.filter(m => client && m.client_id === client.id && m.ativo);

  // Máquinas sem PMOC ou com PMOC vencido (pelo registro mais recente).
  const atrasadas = useMemo(() => {
    const last = new Map<string, string | null>();
    for (const r of clientRecords) if (!last.has(r.machine_id)) last.set(r.machine_id, r.proxima_data);
    return clientMachines.filter(m => pmocSituacao(last.get(m.id)) !== 'em_dia');
  }, [clientRecords, clientMachines]);

  const selectClient = (id: string) => {
    setSelected([]);
    setParams(prev => { const n = new URLSearchParams(prev); n.set('empresa', id); return n; }, { replace: true });
  };
  const toggle = (id: string) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const allSelected = pendentes.length > 0 && selected.length === pendentes.length;

  const handleScan = async (text: string) => {
    setScanOpen(false);
    const qr = parseMachineQr(text);
    if (qr) { navigate(`/manutencao/pmoc/preencher?qr=${qr}`); return; }
    const { data: found } = await supabase.from('maintenance_machines').select('id')
      .eq('company_id', user?.companyId || '').ilike('tag', text.trim()).limit(2);
    if (found?.length === 1) navigate(`/manutencao/pmoc/preencher?maquina=${found[0].id}`);
    else toast({ title: 'Máquina não encontrada', description: 'Confira a etiqueta digitada.', variant: 'destructive' });
  };

  const printReport = async () => {
    if (!client || clientRecords.length === 0) return;
    const win = window.open('', '_blank');
    if (!win) { toast({ title: 'Permita pop-ups para imprimir', variant: 'destructive' }); return; }
    const sigIds = [...new Set(clientRecords.map(r => r.signature_id).filter(Boolean))] as string[];
    const { data: sigs } = sigIds.length
      ? await supabase.from('maintenance_signatures').select('id, signer_nome, signer_cargo, image_data, created_at').in('id', sigIds)
      : { data: [] as { id: string; signer_nome: string; signer_cargo: string | null; image_data: string; created_at: string }[] };
    const sigOf = (id: string | null) => (sigs || []).find(s => s.id === id);
    const block = (r: PmocRecord) => {
      const m = machineOf(r.machine_id);
      const s = sigOf(r.signature_id);
      const image = s && s.image_data.startsWith('data:image/') ? s.image_data : '';
      return `
        <section>
          <h3>${escapeHtml(m?.tag)} — ${escapeHtml(m?.nome)}</h3>
          <p class="meta">${escapeHtml([m?.tipo, m?.setor, m?.local].filter(Boolean).join(' · '))}</p>
          <p class="meta">${r.tipo === 'corretiva' ? 'Corretiva' : 'Preventiva'} em ${escapeHtml(fmtDateTime(r.executado_em))} · Técnico: ${escapeHtml(r.tecnico_nome)} · Próximo: ${escapeHtml(fmtDate(r.proxima_data))}</p>
          <table><tbody>
            ${((r.checklist as unknown as ChecklistAnswer[]) || []).map(a =>
              `<tr><td>${escapeHtml(a.item)}</td><td class="res ${a.resultado === 'nok' ? 'nok' : ''}">${escapeHtml(RESULT_LABEL[a.resultado || ''] || '—')}</td></tr>`).join('')}
          </tbody></table>
          ${r.observacoes ? `<p class="obs"><b>Observações:</b> ${escapeHtml(r.observacoes)}</p>` : ''}
          <div class="sig">${s
            ? `${image ? `<img src="${image}" />` : ''}<p>${escapeHtml(s.signer_nome)}${s.signer_cargo ? ` — ${escapeHtml(s.signer_cargo)}` : ''}<br/>Assinado em ${escapeHtml(fmtDateTime(s.created_at))}</p>`
            : '<p class="pend">Aguardando assinatura do cliente</p>'}</div>
        </section>`;
    };
    win.document.write(`
      <html><head><title>PMOC — ${escapeHtml(client.nome)}</title>
      <style>
        body { font-family: sans-serif; padding: 24px; color: #111; font-size: 12px; }
        h1 { font-size: 18px; margin: 0; } h3 { font-size: 14px; margin: 0 0 2px; }
        .meta { margin: 2px 0; color: #444; } section { border: 1px solid #ccc; border-radius: 6px; padding: 12px; margin-top: 14px; page-break-inside: avoid; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; } td { border-bottom: 1px solid #eee; padding: 3px 4px; }
        .res { text-align: right; white-space: nowrap; } .nok { color: #b91c1c; font-weight: bold; }
        .obs { margin: 8px 0 0; } .sig { margin-top: 10px; } .sig img { max-height: 60px; } .sig p { margin: 2px 0; } .pend { color: #92400e; }
      </style></head><body>
      <h1>PMOC — Plano de Manutenção, Operação e Controle</h1>
      <p class="meta">${escapeHtml(client.nome)}${client.endereco ? ` · ${escapeHtml(client.endereco)}` : ''}</p>
      <p class="meta">Responsável técnico: ${escapeHtml(client.pmoc_responsavel_tecnico || '—')} · Emitido em ${escapeHtml(new Date().toLocaleString('pt-BR'))}</p>
      ${clientRecords.map(block).join('')}
      <script>window.onload = () => window.print();</script></body></html>`);
    win.document.close();
  };

  return (
    <MainLayout>
      <div className="max-w-5xl mx-auto space-y-4 pb-24">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2"><ClipboardCheck className="w-5 h-5" /> PMOC</h1>
            <p className="text-sm text-muted-foreground">Escaneie a máquina, preencha e colha a assinatura do cliente — uma a uma ou todas de uma vez.</p>
          </div>
          <Button onClick={() => setScanOpen(true)} className="h-11"><QrCode className="w-4 h-4 mr-1" /> Escanear máquina</Button>
        </div>

        {clients.length === 0 ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Cadastre uma empresa e as máquinas dela para começar</p>
            <Button asChild><Link to="/manutencao/empresas">Ir para Empresas atendidas</Link></Button>
          </CardContent></Card>
        ) : (
          <>
            <div className="flex gap-2 flex-wrap">
              <Select value={client?.id || ''} onValueChange={selectClient}>
                <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Escolha a empresa" /></SelectTrigger>
                <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
              {client && (
                <Button variant="outline" onClick={printReport} disabled={clientRecords.length === 0}>
                  <Printer className="w-4 h-4 mr-1" /> Imprimir relatório
                </Button>
              )}
            </div>

            {!client ? (
              <Card><CardContent className="py-10 text-center text-muted-foreground">Escolha uma empresa para ver os registros.</CardContent></Card>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <Card><CardContent className="p-3 text-center"><p className="text-2xl font-semibold">{clientMachines.length}</p><p className="text-xs text-muted-foreground">Máquinas</p></CardContent></Card>
                  <Card><CardContent className="p-3 text-center"><p className={`text-2xl font-semibold ${atrasadas.length ? 'text-destructive' : ''}`}>{atrasadas.length}</p><p className="text-xs text-muted-foreground">PMOC a fazer</p></CardContent></Card>
                  <Card><CardContent className="p-3 text-center"><p className={`text-2xl font-semibold ${pendentes.length ? 'text-warning' : ''}`}>{pendentes.length}</p><p className="text-xs text-muted-foreground">Sem assinatura</p></CardContent></Card>
                </div>

                {atrasadas.length > 0 && (
                  <Card><CardContent className="p-4 space-y-2">
                    <p className="text-sm font-semibold flex items-center gap-1"><AlertTriangle className="w-4 h-4 text-warning" /> Máquinas com PMOC a fazer</p>
                    <div className="flex gap-2 flex-wrap">
                      {atrasadas.map(m => (
                        <Button key={m.id} asChild size="sm" variant="outline">
                          <Link to={`/manutencao/pmoc/preencher?maquina=${m.id}`}>{m.tag}</Link>
                        </Button>
                      ))}
                    </div>
                  </CardContent></Card>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-semibold">Registros</p>
                  {pendentes.length > 0 && (
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={allSelected} onCheckedChange={(v) => setSelected(v ? pendentes.map(r => r.id) : [])} />
                      Selecionar todos sem assinatura ({pendentes.length})
                    </label>
                  )}
                </div>

                {isLoading ? (
                  <p className="text-center text-muted-foreground py-10">Carregando...</p>
                ) : clientRecords.length === 0 ? (
                  <Card><CardContent className="py-10 text-center text-muted-foreground">Nenhum PMOC registrado para esta empresa.</CardContent></Card>
                ) : (
                  <div className="space-y-2">
                    {clientRecords.map(r => {
                      const m = machineOf(r.machine_id);
                      const nok = countNaoConformes(r.checklist as unknown as ChecklistAnswer[]);
                      return (
                        <Card key={r.id}><CardContent className="p-3 flex items-start gap-3">
                          {!r.signature_id
                            ? <Checkbox className="mt-1" checked={selected.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Selecionar ${m?.tag || ''}`} />
                            : <CheckCircle2 className="w-4 h-4 mt-1 text-success shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium truncate"><span className="font-mono">{m?.tag || '—'}</span> · {m?.nome}</p>
                              <Badge variant={r.signature_id ? 'secondary' : 'outline'} className="shrink-0">{r.signature_id ? 'Assinado' : 'Sem assinatura'}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {r.tipo === 'corretiva' ? 'Corretiva' : 'Preventiva'} · {fmtDateTime(r.executado_em)} · {r.tecnico_nome}
                            </p>
                            <p className={`text-xs ${nok ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                              {nok ? `${nok} item(ns) não conforme(s)` : 'Tudo conforme'}{r.observacoes ? ` · ${r.observacoes}` : ''}
                            </p>
                          </div>
                        </CardContent></Card>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {selected.length > 0 && client && (
        <div className="fixed bottom-0 inset-x-0 md:left-auto md:right-6 md:bottom-6 md:w-80 p-3 bg-background/95 border-t md:border md:rounded-lg md:shadow-lg z-20">
          <Button className="w-full h-12 text-base" onClick={() => setSignOpen(true)}>
            <PenLine className="w-4 h-4 mr-1" /> Assinar {selected.length} {selected.length === 1 ? 'máquina' : 'máquinas'}
          </Button>
        </div>
      )}

      <QrScanDialog open={scanOpen} onOpenChange={setScanOpen} onResult={handleScan} />
      {client && (
        <PmocSignDialog open={signOpen} onOpenChange={setSignOpen} recordIds={selected} clientName={client.nome}
          defaultSigner={client.responsavel} onSigned={() => setSelected([])} />
      )}
    </MainLayout>
  );
};

export default Pmoc;
