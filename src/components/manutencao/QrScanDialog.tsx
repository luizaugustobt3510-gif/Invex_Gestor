import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onResult: (text: string) => void;
}

/** Leitor de QR pela câmera, com campo para digitar a etiqueta quando a câmera não está disponível. */
export function QrScanDialog({ open, onOpenChange, onResult }: Props) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraError, setCameraError] = useState(false);
  const [manual, setManual] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCameraError(false);
    const stop = async () => {
      const s = scannerRef.current;
      scannerRef.current = null;
      if (s) { try { await s.stop(); } catch { /* já parado */ } }
    };
    const timer = setTimeout(async () => {
      if (cancelled || !document.getElementById('maint-qr-reader')) return;
      try {
        const scanner = new Html5Qrcode('maint-qr-reader');
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 230, height: 230 } },
          async (text) => { await stop(); onResult(text.trim()); },
          () => { /* sem leitura neste quadro */ },
        );
      } catch {
        if (!cancelled) setCameraError(true);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Escanear máquina</DialogTitle>
          <DialogDescription>Aponte a câmera para a etiqueta QR da máquina.</DialogDescription>
        </DialogHeader>
        <div id="maint-qr-reader" className="w-full overflow-hidden rounded-lg bg-muted min-h-[240px]" />
        {cameraError && (
          <p className="text-sm text-destructive">Câmera indisponível. Libere a permissão ou digite a etiqueta abaixo.</p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { onResult(manual.trim()); setManual(''); } }}
        >
          <Input value={manual} onChange={e => setManual(e.target.value)} placeholder="Ou digite a etiqueta (ex.: AC-01)" className="text-base" />
          <Button type="submit" variant="outline">Buscar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
