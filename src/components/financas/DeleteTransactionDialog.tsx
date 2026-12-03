import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Transaction } from "@/lib/financas/transactions";
import { seriesDeleteIds, seriesDeleteSummary, type SeriesDeleteScope, type SeriesRow } from "@/lib/financas/seriesDelete";

const paidNote = (paid: number) => (paid > 0 ? ` · ${paid} já ${paid === 1 ? "pago/recebido" : "pagos/recebidos"}` : "");

export function DeleteTransactionDialog({ transaction, onOpenChange, ownerId }: {
  transaction: Transaction | null; onOpenChange: (open: boolean) => void; ownerId: string;
}) {
  const qc = useQueryClient();
  const [rows, setRows] = useState<SeriesRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const seriesId = transaction?.series_id ?? null;
  const txId = transaction?.id ?? null;

  useEffect(() => {
    setRows(null);
    if (!seriesId) return;
    let cancelled = false;
    supabase.from("personal_transactions")
      .select("id, date, installment_number, status")
      .eq("series_id", seriesId)
      .then(({ data }) => { if (!cancelled) setRows((data ?? []) as SeriesRow[]); });
    return () => { cancelled = true; };
  }, [seriesId, txId]);

  if (!transaction) return null;

  const current: SeriesRow = {
    id: transaction.id,
    date: transaction.original_date ?? transaction.date,
    installment_number: transaction.installment_number,
    status: transaction.status,
  };
  const isSeries = !!seriesId;
  const summary = rows ? seriesDeleteSummary(rows, current) : null;
  const hasOthers = !!summary && summary.all.total > 1;

  const run = async (scope: SeriesDeleteScope) => {
    const ids = seriesDeleteIds(rows ?? [], current, scope);
    setBusy(true);
    const { error } = await supabase.from("personal_transactions").delete().in("id", ids);
    setBusy(false);
    if (error) return toast.error("Não foi possível excluir.");
    toast.success(ids.length > 1 ? `${ids.length} lançamentos excluídos` : "Lançamento excluído");
    qc.invalidateQueries({ queryKey: ["pf-transactions", ownerId] });
    onOpenChange(false);
  };

  const kind = transaction.series_kind === "parcelado" ? "parcelado" : "recorrente";

  return (
    <AlertDialog open onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir "{transaction.description}"?</AlertDialogTitle>
          <AlertDialogDescription>
            {isSeries
              ? `Este lançamento é ${kind}${transaction.installment_number && transaction.installment_total ? ` (${transaction.installment_number} de ${transaction.installment_total})` : ""}. Quer excluir só este ou os demais também?`
              : "O lançamento será apagado de vez."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          {isSeries && !rows && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Conferindo os outros meses...</p>
          )}
          <Button variant="destructive" disabled={busy} onClick={() => run("one")}>
            {isSeries ? "Só este" : "Excluir"}
          </Button>
          {hasOthers && summary.following.total > 1 && summary.following.total < summary.all.total && (
            <Button variant="outline" disabled={busy} onClick={() => run("following")}
              className="h-auto whitespace-normal border-destructive/40 py-2 text-destructive hover:bg-destructive/10 hover:text-destructive">
              Este e os próximos ({summary.following.total}{paidNote(summary.following.paid)})
            </Button>
          )}
          {hasOthers && (
            <Button variant="outline" disabled={busy} onClick={() => run("all")}
              className="h-auto whitespace-normal border-destructive/40 py-2 text-destructive hover:bg-destructive/10 hover:text-destructive">
              Todos ({summary.all.total}{paidNote(summary.all.paid)})
            </Button>
          )}
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>Cancelar</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
