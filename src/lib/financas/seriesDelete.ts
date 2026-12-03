// Decide quais lançamentos de uma série (recorrente ou parcelada) saem quando um deles é excluído.
export type SeriesDeleteScope = "one" | "following" | "all";

export type SeriesRow = {
  id: string;
  date: string;
  installment_number: number | null;
  status?: "pago" | "pendente";
};

const position = (r: SeriesRow) => r.installment_number ?? Number.NaN;

/** Verdadeiro quando `row` vem depois (ou é o próprio) `current` na série. */
function isFromCurrentOn(row: SeriesRow, current: SeriesRow) {
  if (row.id === current.id) return true;
  const a = position(row);
  const b = position(current);
  if (!Number.isNaN(a) && !Number.isNaN(b) && a !== b) return a > b;
  return row.date > current.date;
}

export function seriesDeleteIds(rows: SeriesRow[], current: SeriesRow, scope: SeriesDeleteScope): string[] {
  if (scope === "one") return [current.id];
  const picked = scope === "all" ? rows : rows.filter((r) => isFromCurrentOn(r, current));
  const ids = new Set(picked.map((r) => r.id));
  ids.add(current.id);
  return Array.from(ids);
}

/** Quantos lançamentos cada opção apaga e quantos deles já estão pagos/recebidos. */
export function seriesDeleteSummary(rows: SeriesRow[], current: SeriesRow) {
  const count = (scope: SeriesDeleteScope) => {
    const ids = new Set(seriesDeleteIds(rows, current, scope));
    const paid = rows.filter((r) => ids.has(r.id) && r.status === "pago").length;
    return { total: ids.size, paid };
  };
  return { following: count("following"), all: count("all") };
}
