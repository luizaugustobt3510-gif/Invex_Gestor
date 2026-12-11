import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { MainLayout } from '@/components/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useMaintClients, useMaintMachines, usePmocRecords, fmtDate, type MaintMachine } from '@/hooks/useManutencao';
import { MachineHistoryDialog } from '@/components/manutencao/MachineHistoryDialog';
import { escapeHtml, machineQrUrl, pmocSituacao } from '@/lib/manutencao/chamados';
import { AirVent, ClipboardCheck, History, Pencil, Plus, Printer, QrCode, Search, Trash2 } from 'lucide-react';

const TIPOS = ['Split', 'Cassete', 'Piso-teto', 'Janela', 'Multi-split', 'VRF', 'Self contained', 'Chiller', 'Fancoil', 'Câmara fria', 'Outro'];
const emptyForm = { client_id: '', tag: '', nome: '', tipo: 'Split', marca: '', modelo: '', capacidade_btu: '', setor: '', local: '', observacoes: '' };
const SITUACAO = {
  nunca: { label: 'PMOC nunca feito', cls: 'bg-muted text-muted-foreground' },
  vencido: { label: 'PMOC vencido', cls: 'bg-destructive/10 text-destructive' },
  em_dia: { label: 'PMOC em dia', cls: 'bg-success-light text-success' },
} as const;

const Maquinas = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const clientFilter = params.get('empresa') || 'todas';
  const search = params.get('busca') || '';
  const { data: clients = [] } = useMaintClients();
  const { data: machines = [], isLoading } = useMaintMachines();
  const { data: records = [] } = usePmocRecords();
  const [editing, setEditing] = useState<MaintMachine | 'new' | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<MaintMachine | null>(null);
  const [qr, setQr] = useState<{ machine: MaintMachine; image: string } | null>(null);
  const [toDelete, setToDelete] = useState<MaintMachine | null>(null);

  const clientName = (id: string) => clients.find(c => c.id === id)?.nome || '—';
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && value !== 'todas') next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  // Próxima data de PMOC por máquina (registro mais recente).
  const proximaPorMaquina = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const r of records) if (!map.has(r.machine_id)) map.set(r.machine_id, r.proxima_data);
    return map;
  }, [records]);

  const filtered = machines.filter(m =>
    (clientFilter === 'todas' || m.client_id === clientFilter) &&
    (!search || `${m.tag} ${m.nome} ${m.setor || ''} ${m.local || ''}`.toLowerCase().includes(search.toLowerCase())));

  const openForm = (m: MaintMachine | 'new') => {
    setEditing(m);
    setForm(m === 'new'
      ? { ...emptyForm, client_id: clientFilter !== 'todas' ? clientFilter : (clients[0]?.id || '') }
      : {
        client_id: m.client_id, tag: m.tag, nome: m.nome, tipo: m.tipo, marca: m.marca || '', modelo: m.modelo || '',
        capacidade_btu: m.capacidade_btu ? String(m.capacidade_btu) : '', setor: m.setor || '', local: m.local || '', observacoes: m.observacoes || '',
      });
  };

  const handleSave = async () => {
    if (!user?.companyId || !form.client_id || !form.tag.trim() || !form.nome.trim()) {
      toast({ title: 'Preencha empresa, etiqueta e nome', variant: 'destructive' }); return;
    }
    const payload = {
      client_id: form.client_id, tag: form.tag.trim().toUpperCase(), nome: form.nome.trim(), tipo: form.tipo,
      marca: form.marca.trim() || null, modelo: form.modelo.trim() || null,
      capacidade_btu: parseInt(form.capacidade_btu) || null,
      setor: form.setor.trim() || null, local: form.local.trim() || null, observacoes: form.observacoes.trim() || null,
    };
    setSaving(true);
    const { error } = editing === 'new'
      ? await supabase.from('maintenance_machines').insert({ ...payload, company_id: user.companyId })
      : await supabase.from('maintenance_machines').update(payload).eq('id', (editing as MaintMachine).id);
    setSaving(false);
    if (error) {
      toast({
        title: 'Erro ao salvar',
        description: error.code === '23505' ? 'Já existe uma máquina com esta etiqueta nesta empresa.' : error.message,
        variant: 'destructive',
      });
      return;
    }
    toast({ title: 'Máquina salva' });
    setEditing(null);
    qc.invalidateQueries({ queryKey: ['maint-machines'] });
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    const m = toDelete;
    setToDelete(null);
    const { data, error } = await supabase.from('maintenance_machines').delete().eq('id', m.id).select('id');
    if (error || !data?.length) { toast({ title: 'Não foi possível excluir', description: error?.message, variant: 'destructive' }); return; }
    toast({ title: 'Máquina excluída' });
    qc.invalidateQueries({ queryKey: ['maint-machines'] });
  };

  const qrImage = (m: MaintMachine, width = 320) => QRCode.toDataURL(machineQrUrl(window.location.origin, m.qr_token), { margin: 1, width });

  const printLabels = async (list: MaintMachine[]) => {
    if (list.length === 0) return;
    const win = window.open('', '_blank');
    if (!win) { toast({ title: 'Permita pop-ups para imprimir', variant: 'destructive' }); return; }
    const images = await Promise.all(list.map(m => qrImage(m, 240)));
    win.document.write(`
      <html><head><title>Etiquetas de máquinas</title>
      <style>
        body { font-family: sans-serif; padding: 16px; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
        .item { text-align: center; border: 1px solid #bbb; padding: 12px; border-radius: 8px; page-break-inside: avoid; }
        .item img { width: 150px; height: 150px; }
        .tag { font-weight: bold; font-size: 16px; margin: 4px 0 0; }
        .nome, .cli { font-size: 11px; margin: 2px 0; }
        .hint { font-size: 10px; color: #555; margin-top: 4px; }
      </style></head><body><div class="grid">
      ${list.map((m, i) => `
        <div class="item">
          <img src="${images[i]}" />
          <p class="tag">${escapeHtml(m.tag)}</p>
          <p class="nome">${escapeHtml(m.nome)}</p>
          <p class="cli">${escapeHtml(clientName(m.client_id))}</p>
          <p class="hint">Problema? Aponte a câmera e abra um chamado</p>
        </div>`).join('')}
      </div><script>window.onload = () => window.print();</script></body></html>`);
    win.document.close();
  };

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2"><AirVent className="w-5 h-5" /> Máquinas</h1>
            <p className="text-sm text-muted-foreground">Equipamentos de climatização por empresa, com etiqueta QR e histórico.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => printLabels(filtered)} disabled={filtered.length === 0}>
              <Printer className="w-4 h-4 mr-1" /> Imprimir etiquetas ({filtered.length})
            </Button>
            <Button onClick={() => openForm('new')} disabled={clients.length === 0}><Plus className="w-4 h-4 mr-1" /> Nova máquina</Button>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Select value={clientFilter} onValueChange={(v) => setParam('empresa', v)}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as empresas</SelectItem>
              {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setParam('busca', e.target.value)} placeholder="Buscar por etiqueta, nome ou local" className="pl-9 text-base" />
          </div>
        </div>

        {clients.length === 0 ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Cadastre primeiro uma empresa atendida</p>
            <Button asChild><Link to="/manutencao/empresas">Ir para Empresas atendidas</Link></Button>
          </CardContent></Card>
        ) : isLoading ? (
          <p className="text-center text-muted-foreground py-10">Carregando...</p>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Nenhuma máquina encontrada.</CardContent></Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map(m => {
              const sit = SITUACAO[pmocSituacao(proximaPorMaquina.get(m.id))];
              const proxima = proximaPorMaquina.get(m.id);
              return (
                <Card key={m.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono font-semibold">{m.tag}</p>
                        <p className="text-sm truncate">{m.nome}</p>
                        <p className="text-xs text-muted-foreground truncate">{clientName(m.client_id)}</p>
                      </div>
                      <Badge variant="secondary" className="shrink-0">{m.tipo}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[m.setor, m.local, m.capacidade_btu ? `${m.capacidade_btu.toLocaleString('pt-BR')} BTU` : null].filter(Boolean).join(' · ') || 'Local não informado'}
                    </p>
                    <span className={`inline-block text-xs font-medium rounded-full px-2 py-0.5 ${sit.cls}`}>
                      {sit.label}{proxima ? ` · próximo ${fmtDate(proxima)}` : ''}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <Button asChild size="sm"><Link to={`/manutencao/pmoc/preencher?maquina=${m.id}`}><ClipboardCheck className="w-3.5 h-3.5 mr-1" /> PMOC</Link></Button>
                      <Button size="sm" variant="outline" onClick={async () => setQr({ machine: m, image: await qrImage(m) })}><QrCode className="w-3.5 h-3.5 mr-1" /> QR</Button>
                      <Button size="sm" variant="outline" onClick={() => setHistory(m)}><History className="w-3.5 h-3.5 mr-1" /> Histórico</Button>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="flex-1" aria-label="Editar" onClick={() => openForm(m)}><Pencil className="w-3.5 h-3.5" /></Button>
                        <Button size="sm" variant="outline" className="flex-1" aria-label="Excluir" onClick={() => setToDelete(m)}><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Nova máquina' : 'Editar máquina'}</DialogTitle>
            <DialogDescription>A etiqueta é o código que vai impresso junto do QR.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Empresa *</Label>
              <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })} disabled={editing !== 'new'}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Etiqueta *</Label>
                <Input value={form.tag} onChange={e => setForm({ ...form, tag: e.target.value })} maxLength={30} placeholder="AC-01" className="text-base" /></div>
              <div><Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
            <div><Label>Nome *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} maxLength={120} placeholder="Ar da sala de reunião" className="text-base" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Setor</Label>
                <Input value={form.setor} onChange={e => setForm({ ...form, setor: e.target.value })} maxLength={80} className="text-base" /></div>
              <div><Label>Local / sala</Label>
                <Input value={form.local} onChange={e => setForm({ ...form, local: e.target.value })} maxLength={80} className="text-base" /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Marca</Label>
                <Input value={form.marca} onChange={e => setForm({ ...form, marca: e.target.value })} maxLength={60} className="text-base" /></div>
              <div><Label>Modelo</Label>
                <Input value={form.modelo} onChange={e => setForm({ ...form, modelo: e.target.value })} maxLength={60} className="text-base" /></div>
              <div><Label>BTU</Label>
                <Input type="number" min={0} inputMode="numeric" value={form.capacidade_btu} onChange={e => setForm({ ...form, capacidade_btu: e.target.value })} className="text-base" /></div>
            </div>
            <div><Label>Observações</Label>
              <Input value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} maxLength={300} className="text-base" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!qr} onOpenChange={(o) => !o && setQr(null)}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>{qr?.machine.tag} — {qr?.machine.nome}</DialogTitle>
            <DialogDescription>Cole a etiqueta na máquina. Ao ler, a pessoa abre um chamado e o técnico preenche o PMOC.</DialogDescription>
          </DialogHeader>
          {qr && <img src={qr.image} alt={`QR da máquina ${qr.machine.tag}`} className="w-64 h-64 mx-auto" />}
          {qr && <Button onClick={() => printLabels([qr.machine])}><Printer className="w-4 h-4 mr-1" /> Imprimir etiqueta</Button>}
        </DialogContent>
      </Dialog>

      <MachineHistoryDialog machine={history} onOpenChange={(o) => !o && setHistory(null)} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a máquina {toDelete?.tag}?</AlertDialogTitle>
            <AlertDialogDescription>Os registros de PMOC desta máquina serão apagados de forma permanente. Os chamados ficam sem máquina vinculada.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default Maquinas;
