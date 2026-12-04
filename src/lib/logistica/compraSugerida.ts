/**
 * Compra sugerida da Curva ABC, sempre descontando o estoque atual.
 * O resultado salvo da Curva ABC guarda o estoque do dia em que foi calculada;
 * aqui a sugestão é refeita com a quantidade que o material tem agora.
 */
export interface AbcCompraSnapshot {
  compraSugerida?: number | null;
  estoqueIdeal?: number | null;
  estoqueAtual?: number | null;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Estoque ideal do material segundo a Curva ABC, ou null quando não dá para saber. */
export function estoqueIdealAbc(abc: AbcCompraSnapshot | null | undefined): number | null {
  if (!abc) return null;
  const ideal = num(abc.estoqueIdeal);
  if (ideal !== null) return Math.max(0, ideal);
  // Resultados antigos sem estoque ideal: ideal = o que faltava + o que havia.
  const compra = num(abc.compraSugerida);
  const estoqueNaEpoca = num(abc.estoqueAtual);
  if (compra !== null && compra > 0 && estoqueNaEpoca !== null) return compra + estoqueNaEpoca;
  return null;
}

/** Quanto comprar agora: estoque ideal menos a quantidade atual, nunca negativo. */
export function compraSugeridaAtual(
  abc: AbcCompraSnapshot | null | undefined,
  estoqueAtual: number | null | undefined,
): number {
  if (!abc) return 0;
  const ideal = estoqueIdealAbc(abc);
  if (ideal === null) return Math.max(0, Math.ceil(num(abc.compraSugerida) ?? 0));
  return Math.max(0, Math.ceil(ideal - (num(estoqueAtual) ?? 0)));
}
