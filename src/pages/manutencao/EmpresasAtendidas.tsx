import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { MainLayout } from '@/components/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useMaintClients, useMaintMachines, type MaintClient } from '@/hooks/useManutencao';
import { PMOC_CHECKLIST_PADRAO, checklistItems, portalUrl, parseTicketOptions } from '@/lib/manutencao/chamados';
import { Building2, Copy, Link2, Pencil, Plus, QrCode, RefreshCw, Trash2, AirVent } from 'lucide-react';

const emptyForm = { nome: '', responsavel: '', telefone: '', endereco: '', pmoc_responsavel_tecnico: '', pmoc_periodicidade_dias: '30', checklist: '', ticketOptions: '' };

const EmpresasAtendidas = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: clients = [], isLoading } = useMaintClients();
  const { data: machines = [] } = useMaintMachines();
  const [editing, setEditing] = useState<MaintClient | 'new' | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [qr, setQr] = useState<{ client: MaintClient; image: string } | null>(null);
  const [confirm, setConfirm] = useState<{ type: 'regen' | 'delete'; client: MaintClient } | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ['maint-clients'] });
  const linkOf = (c: MaintClient) => portalUrl(c.portal_token);

  const openForm = (c: MaintClient | 'new') => {
    setEditing(c);
    setForm(c === 'new' ? emptyForm : {
      nome: c.nome, responsavel: c.responsavel || '', telefone: c.telefone || '', endereco: c.endereco || '',
      pmoc_responsavel_tecnico: c.pmoc_responsavel_tecnico || '',
      pmoc_periodicidade_dias: String(c.pmoc_periodicidade_dias),
      checklist: Array.isArray(c.pmoc_checklist) ? (c.pmoc_checklist as string[]).join('\n') : '',
      ticketOptions: (c.ticket_options || []).join('\n'),
    });
  };

  const handleSave = async () => {
    if (!user?.companyId || form.nome.trim().length < 2) {
      toast({ title: 'Informe o nome da empresa', variant: 'destructive' }); return;
    }
    const custom = form.checklist.split('\n').map(l => l.trim()).filter(Boolean);
    let ticketOptions: string[];
    try { ticketOptions = parseTicketOptions(form.ticketOptions); }
    catch (e) { toast({ title: (e as Error).message, variant: 'destructive' }); return; }
    const payload = {
      nome: form.nome.trim(),
      responsavel: form.responsavel.trim() || null,
      telefone: form.telefone.trim() || null,
      endereco: form.endereco.trim() || null,
      pmoc_responsavel_tecnico: form.pmoc_responsavel_tecnico.trim() || null,
      pmoc_periodicidade_dias: Math.max(1, parseInt(form.pmoc_periodicidade_dias) || 30),
      pmoc_checklist: custom.length > 0 ? custom : null,
      ticket_options: ticketOptions,
    };
    setSaving(true);
    const { error } = editing === 'new'
      ? await supabase.from('maintenance_clients').insert({ ...payload, company_id: user.companyId })
      : await supabase.from('maintenance_clients').update(payload).eq('id', (editing as MaintClient).id);
    setSaving(false);
    if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); return; }
    toast({ title: 'Empresa salva' });
    setEditing(null);
    refresh();
  };

  const copyLink = async (c: MaintClient) => {
    try {
      await navigator.clipboard.writeText(linkOf(c));
      toast({ title: 'Link copiado', description: 'Envie para a empresa abrir chamados.' });
    } catch {
      toast({ title: 'Copie o link', description: linkOf(c) });
    }
  };

  const showQr = async (c: MaintClient) => {
    const image = await QRCode.toDataURL(linkOf(c), { margin: 1, width: 320 });
    setQr({ client: c, image });
  };

  const togglePortal = async (c: MaintClient, ativo: boolean) => {
    const { error } = await supabase.from('maintenance_clients').update({ portal_ativo: ativo }).eq('id', c.id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    toast({ title: ativo ? 'Link ativado' : 'Link desativado' });
    refresh();
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const { type, client } = confirm;
    setConfirm(null);
    if (type === 'regen') {
      const token = crypto.randomUUID().replace(/-/g, '');
      const { error } = await supabase.from('maintenance_clients').update({ portal_token: token }).eq('id', client.id);
      if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
      toast({ title: 'Novo link gerado', description: 'O link antigo deixou de funcionar.' });
    } else {
      const { data, error } = await supabase.from('maintenance_clients').delete().eq('id', client.id).select('id');
      if (error || !data?.length) {
        toast({ title: 'Não foi possível excluir', description: error?.message, variant: 'destructive' }); return;
      }
      toast({ title: 'Empresa excluída' });
      qc.invalidateQueries({ queryKey: ['maint-machines'] });
    }
    refresh();
  };

  return (
    <MainLayout>
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2"><Building2 className="w-5 h-5" /> Empresas atendidas</h1>
            <p className="text-sm text-muted-foreground">Cada empresa tem as suas máquinas e um link próprio para abrir chamados sem login.</p>
          </div>
          <Button onClick={() => openForm('new')}><Plus className="w-4 h-4 mr-1" /> Nova empresa</Button>
        </div>

        {isLoading ? (
          <p className="text-center text-muted-foreground py-10">Carregando...</p>
        ) : clients.length === 0 ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <Building2 className="w-10 h-10 mx-auto text-muted-foreground" />
            <p className="font-medium">Nenhuma empresa cadastrada</p>
            <p className="text-sm text-muted-foreground">Cadastre a primeira empresa (pode ser a sua própria) para registrar máquinas e receber chamados.</p>
            <Button onClick={() => openForm('new')}><Plus className="w-4 h-4 mr-1" /> Nova empresa</Button>
          </CardContent></Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {clients.map(c => {
              const total = machines.filter(m => m.client_id === c.id).length;
              return (
                <Card key={c.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{c.nome}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {[c.responsavel, c.telefone].filter(Boolean).join(' · ') || 'Sem contato informado'}
                        </p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => openForm(c)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => setConfirm({ type: 'delete', client: c })}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <Badge variant="secondary">{c.ticket_options?.length || 0} opções de chamado</Badge>
                      <Badge variant="secondary"><AirVent className="w-3 h-3 mr-1" /> {total} {total === 1 ? 'máquina' : 'máquinas'}</Badge>
                      <Badge variant="secondary">PMOC a cada {c.pmoc_periodicidade_dias} dias</Badge>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium flex items-center gap-1"><Link2 className="w-4 h-4" /> Link de chamados</span>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          {c.portal_ativo ? 'Ativo' : 'Desativado'}
                          <Switch checked={c.portal_ativo} onCheckedChange={(v) => togglePortal(c, v)} aria-label="Ativar link" />
                        </label>
                      </div>
                      <p className="text-xs text-muted-foreground break-all">{linkOf(c)}</p>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline" onClick={() => copyLink(c)}><Copy className="w-3.5 h-3.5 mr-1" /> Copiar</Button>
                        <Button size="sm" variant="outline" onClick={() => showQr(c)}><QrCode className="w-3.5 h-3.5 mr-1" /> QR do link</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirm({ type: 'regen', client: c })}><RefreshCw className="w-3.5 h-3.5 mr-1" /> Trocar link</Button>
                      </div>
                    </div>
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link to={`/manutencao/maquinas?empresa=${c.id}`}>Ver máquinas</Link>
                    </Button>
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
            <DialogTitle>{editing === 'new' ? 'Nova empresa atendida' : 'Editar empresa'}</DialogTitle>
            <DialogDescription>Dados da empresa e do plano de PMOC dela.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="maint-client-name">Nome da empresa *</Label>
              <Input id="maint-client-name" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} maxLength={120} className="text-base" /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Label>Responsável</Label>
                <Input value={form.responsavel} onChange={e => setForm({ ...form, responsavel: e.target.value })} maxLength={120} className="text-base" /></div>
              <div><Label>Telefone</Label>
                <Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} maxLength={30} inputMode="tel" className="text-base" /></div>
            </div>
            <div><Label>Endereço</Label>
              <Input value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} maxLength={200} className="text-base" /></div>
            <div className="border-t pt-3 space-y-2">
              <Label htmlFor="ticket-options">Opções de chamados (uma por linha)</Label>
              <Textarea id="ticket-options" rows={5} value={form.ticketOptions} onChange={e => setForm({ ...form, ticketOptions: e.target.value })} className="text-base" />
              <p className="text-xs text-muted-foreground">Cadastre até 30 opções para o link e o QR desta empresa. Sem opções cadastradas, a pessoa digita o problema. Não há lista padrão.</p>
            </div>
            <div className="border-t pt-3 space-y-3">
              <p className="text-sm font-semibold">Plano de PMOC</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><Label>Responsável técnico</Label>
                  <Input value={form.pmoc_responsavel_tecnico} onChange={e => setForm({ ...form, pmoc_responsavel_tecnico: e.target.value })} maxLength={120} placeholder="Nome e registro" className="text-base" /></div>
                <div><Label>Repetir a cada (dias)</Label>
                  <Input type="number" min={1} value={form.pmoc_periodicidade_dias} onChange={e => setForm({ ...form, pmoc_periodicidade_dias: e.target.value })} inputMode="numeric" className="text-base" /></div>
              </div>
              <div>
                <Label>Itens de verificação (um por linha)</Label>
                <Textarea rows={6} value={form.checklist} onChange={e => setForm({ ...form, checklist: e.target.value })}
                  placeholder={PMOC_CHECKLIST_PADRAO.join('\n')} className="text-base" />
                <p className="text-xs text-muted-foreground mt-1">
                  Em branco usa a lista padrão de climatização ({checklistItems(null).length} itens).
                </p>
              </div>
            </div>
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
            <DialogTitle>Chamados — {qr?.client.nome}</DialogTitle>
            <DialogDescription>Quem ler este QR abre a tela de chamados desta empresa.</DialogDescription>
          </DialogHeader>
          {qr && <img src={qr.image} alt="QR do link de chamados" className="w-64 h-64 mx-auto" />}
          {qr && <Button asChild variant="outline"><a href={qr.image} download={`chamados-${qr.client.nome}.png`}>Baixar imagem</a></Button>}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.type === 'regen' ? 'Trocar o link de chamados?' : `Excluir ${confirm?.client.nome}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.type === 'regen'
                ? 'O link atual deixa de funcionar na hora. Você precisará enviar o novo link para a empresa. As etiquetas QR das máquinas continuam valendo.'
                : 'As máquinas, os chamados e os registros de PMOC desta empresa serão apagados de forma permanente.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>{confirm?.type === 'regen' ? 'Trocar link' : 'Excluir'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default EmpresasAtendidas;
