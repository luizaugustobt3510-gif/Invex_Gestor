import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { PmocSignDialog } from '@/components/manutencao/PmocSignDialog';
import { QrScanDialog } from '@/components/manutencao/QrScanDialog';
import { fmtDate, type MaintClient, type MaintMachine } from '@/hooks/useManutencao';
import {
  checklistComplete, checklistItems, parseMachineQr, proximaData, type ChecklistAnswer, type ChecklistResult,
} from '@/lib/manutencao/chamados';
import { Check, CheckCircle2, Minus, PenLine, QrCode, X } from 'lucide-react';

const OPCOES: { value: ChecklistResult; label: string; icon: JSX.Element; on: string }[] = [
  { value: 'ok', label: 'Conforme', icon: <Check className="w-4 h-4" />, on: 'bg-success text-success-foreground border-success' },
  { value: 'nok', label: 'Não conforme', icon: <X className="w-4 h-4" />, on: 'bg-destructive text-destructive-foreground border-destructive' },
  { value: 'na', label: 'N/A', icon: <Minus className="w-4 h-4" />, on: 'bg-muted-foreground text-background border-muted-foreground' },
];

/** Preenchimento do PMOC de uma máquina: aberto pelo QR, pela lista de máquinas ou por um chamado. */
const PmocPreencher = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const machineId = params.get('maquina');
  const qrToken = parseMachineQr(params.get('qr') || '');
  const ticketId = params.get('chamado');
  const [answers, setAnswers] = useState<ChecklistAnswer[]>([]);
  const [tipo, setTipo] = useState<'preventiva' | 'corretiva'>(ticketId ? 'corretiva' : 'preventiva');
  const [obs, setObs] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['pmoc-fill-machine', machineId, qrToken],
    enabled: !!(machineId || qrToken),
    queryFn: async () => {
      let q = supabase.from('maintenance_machines').select('*');
      q = machineId ? q.eq('id', machineId) : q.eq('qr_token', qrToken!);
      const { data: machine } = await q.maybeSingle();
      if (!machine) return null;
      const { data: client } = await supabase.from('maintenance_clients').select('*').eq('id', machine.client_id).maybeSingle();
      return client ? { machine: machine as MaintMachine, client: client as MaintClient } : null;
    },
  });

  const items = useMemo(() => checklistItems(data?.client.pmoc_checklist), [data?.client.pmoc_checklist]);
  useEffect(() => {
    setAnswers(items.map(item => ({ item, resultado: null })));
    setSavedId(null);
    setObs('');
  }, [items, data?.machine.id]);

  const setAnswer = (i: number, resultado: ChecklistResult) =>
    setAnswers(prev => prev.map((a, idx) => idx === i ? { ...a, resultado } : a));
  const answered = answers.filter(a => a.resultado !== null).length;

  const handleScan = async (text: string) => {
    setScanOpen(false);
    const qr = parseMachineQr(text);
    if (qr) { navigate(`/manutencao/pmoc/preencher?qr=${qr}`); return; }
    const { data: found } = await supabase.from('maintenance_machines').select('id')
      .eq('company_id', user?.companyId || '').ilike('tag', text.trim()).limit(2);
    if (found?.length === 1) navigate(`/manutencao/pmoc/preencher?maquina=${found[0].id}`);
    else toast({ title: 'Máquina não encontrada', description: 'Confira a etiqueta ou abra pela lista de máquinas.', variant: 'destructive' });
  };

  const handleSave = async () => {
    if (!data || !user?.companyId) return;
    if (!checklistComplete(answers)) { toast({ title: 'Responda todos os itens', variant: 'destructive' }); return; }
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    const now = new Date();
    const { data: row, error } = await supabase.from('pmoc_records').insert({
      company_id: data.machine.company_id,
      client_id: data.client.id,
      machine_id: data.machine.id,
      ticket_id: ticketId || null,
      tipo,
      executado_em: now.toISOString(),
      tecnico_id: auth.user?.id || null,
      tecnico_nome: user.nome,
      checklist: answers as never,
      observacoes: obs.trim() || null,
      proxima_data: proximaData(now, data.client.pmoc_periodicidade_dias),
    }).select('id').single();
    setSaving(false);
    if (error || !row) { toast({ title: 'Não foi possível salvar', description: error?.message, variant: 'destructive' }); return; }
    setSavedId(row.id);
    qc.invalidateQueries({ queryKey: ['pmoc-records'] });
    toast({ title: 'PMOC salvo' });
  };

  const scanButton = (
    <Button variant="outline" onClick={() => setScanOpen(true)}><QrCode className="w-4 h-4 mr-1" /> Escanear outra máquina</Button>
  );

  return (
    <MainLayout>
      <div className="max-w-xl mx-auto space-y-4 pb-28">
        {!machineId && !qrToken ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <QrCode className="w-10 h-10 mx-auto text-muted-foreground" />
            <p className="font-medium">Escaneie a etiqueta da máquina</p>
            <Button onClick={() => setScanOpen(true)}><QrCode className="w-4 h-4 mr-1" /> Escanear QR</Button>
          </CardContent></Card>
        ) : isLoading ? (
          <p className="text-center text-muted-foreground py-10">Carregando máquina...</p>
        ) : !data ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Máquina não encontrada</p>
            <p className="text-sm text-muted-foreground">Esta etiqueta não pertence à sua empresa ou a máquina foi excluída.</p>
            {scanButton}
          </CardContent></Card>
        ) : savedId ? (
          <Card><CardContent className="py-8 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 mx-auto text-success" />
            <div>
              <p className="font-semibold text-lg">PMOC salvo — {data.machine.tag}</p>
              <p className="text-sm text-muted-foreground">
                Próximo previsto para {fmtDate(proximaData(new Date(), data.client.pmoc_periodicidade_dias))}
              </p>
            </div>
            <div className="grid gap-2">
              <Button onClick={() => setSignOpen(true)}><PenLine className="w-4 h-4 mr-1" /> Cliente assina agora</Button>
              {scanButton}
              <Button asChild variant="ghost"><Link to={`/manutencao/pmoc?empresa=${data.client.id}`}>Ver registros e assinar em lote</Link></Button>
            </div>
          </CardContent></Card>
        ) : (
          <>
            <Card><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{data.client.nome}</p>
              <p className="font-mono font-semibold text-lg">{data.machine.tag}</p>
              <p className="text-sm">{data.machine.nome}</p>
              <p className="text-xs text-muted-foreground">
                {[data.machine.tipo, data.machine.setor, data.machine.local].filter(Boolean).join(' · ')}
              </p>
              <div className="grid grid-cols-2 gap-2 mt-3">
                {(['preventiva', 'corretiva'] as const).map(t => (
                  <Button key={t} size="sm" variant={tipo === t ? 'default' : 'outline'} onClick={() => setTipo(t)}>
                    {t === 'preventiva' ? 'Preventiva' : 'Corretiva'}
                  </Button>
                ))}
              </div>
            </CardContent></Card>

            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{answered} de {answers.length} itens</p>
              <Button size="sm" variant="outline" onClick={() => setAnswers(prev => prev.map(a => ({ ...a, resultado: a.resultado ?? 'ok' })))}>
                <Check className="w-4 h-4 mr-1" /> Marcar o resto como conforme
              </Button>
            </div>

            <div className="space-y-2">
              {answers.map((a, i) => (
                <Card key={a.item}><CardContent className="p-3 space-y-2">
                  <p className="text-sm font-medium">{i + 1}. {a.item}</p>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label={a.item}>
                    {OPCOES.map(o => (
                      <button key={o.value} type="button" aria-pressed={a.resultado === o.value} onClick={() => setAnswer(i, o.value)}
                        className={`min-h-11 rounded-md border text-xs font-medium flex items-center justify-center gap-1 transition-colors ${a.resultado === o.value ? o.on : 'bg-background hover:bg-muted'}`}>
                        {o.icon}{o.label}
                      </button>
                    ))}
                  </div>
                </CardContent></Card>
              ))}
            </div>

            <div>
              <Label>Observações</Label>
              <Textarea rows={3} value={obs} onChange={e => setObs(e.target.value)} maxLength={1000}
                placeholder="Peças trocadas, medições, pendências..." className="text-base" />
            </div>

            <div className="fixed bottom-0 inset-x-0 md:left-auto md:right-6 md:bottom-6 md:w-80 p-3 bg-background/95 border-t md:border md:rounded-lg md:shadow-lg z-20">
              <Button className="w-full h-12 text-base" onClick={handleSave} disabled={saving || !checklistComplete(answers)}>
                {saving ? 'Salvando...' : checklistComplete(answers) ? 'Salvar PMOC' : `Faltam ${answers.length - answered} itens`}
              </Button>
            </div>
          </>
        )}
      </div>

      <QrScanDialog open={scanOpen} onOpenChange={setScanOpen} onResult={handleScan} />
      {data && savedId && (
        <PmocSignDialog open={signOpen} onOpenChange={setSignOpen} recordIds={[savedId]} clientName={data.client.nome}
          defaultSigner={data.client.responsavel} onSigned={() => navigate(`/manutencao/pmoc?empresa=${data.client.id}`)} />
      )}
    </MainLayout>
  );
};

export default PmocPreencher;
