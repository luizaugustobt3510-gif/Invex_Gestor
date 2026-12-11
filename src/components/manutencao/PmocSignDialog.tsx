import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { DocumentSignaturePicker, DocumentSignatureValue } from '@/components/DocumentSignaturePicker';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  recordIds: string[];
  clientName: string;
  defaultSigner?: string | null;
  onSigned?: () => void;
}

/** Assinatura do cliente para um ou vários registros de PMOC de uma só vez. */
export function PmocSignDialog({ open, onOpenChange, recordIds, clientName, defaultSigner, onSigned }: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [nome, setNome] = useState(defaultSigner || '');
  const [cargo, setCargo] = useState('');
  const [sig, setSig] = useState<DocumentSignatureValue>({ mode: 'none' });
  const [saving, setSaving] = useState(false);

  const image = sig.mode === 'now' ? sig.dataUrl : sig.mode === 'saved' ? sig.signedUrl : undefined;

  const handleSign = async () => {
    if (nome.trim().length < 2) { toast({ title: 'Informe o nome de quem assina', variant: 'destructive' }); return; }
    if (!image || !image.startsWith('data:image/')) {
      toast({ title: 'Faça a assinatura', description: 'Escolha uma assinatura salva ou toque em "Assinar agora".', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await supabase.rpc('pmoc_sign', { _record_ids: recordIds, _nome: nome.trim(), _cargo: cargo.trim(), _image: image });
    setSaving(false);
    if (error) { toast({ title: 'Não foi possível assinar', description: error.message, variant: 'destructive' }); return; }
    toast({ title: recordIds.length > 1 ? `${recordIds.length} máquinas assinadas` : 'PMOC assinado' });
    qc.invalidateQueries({ queryKey: ['pmoc-records'] });
    onOpenChange(false);
    onSigned?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assinatura do cliente</DialogTitle>
          <DialogDescription>
            {clientName} · {recordIds.length === 1 ? '1 máquina' : `${recordIds.length} máquinas — uma assinatura vale para todas`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Nome de quem assina *</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} maxLength={120} className="text-base" />
            </div>
            <div>
              <Label>Cargo</Label>
              <Input value={cargo} onChange={e => setCargo(e.target.value)} maxLength={80} placeholder="Ex.: Gerente" className="text-base" />
            </div>
          </div>
          {open && <DocumentSignaturePicker label="Assinatura" onChange={setSig} />}
          <p className="text-xs text-muted-foreground">Depois de assinado, o registro não pode mais ser alterado.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSign} disabled={saving}>{saving ? 'Assinando...' : 'Confirmar assinatura'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
