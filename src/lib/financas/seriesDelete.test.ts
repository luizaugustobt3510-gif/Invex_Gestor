import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { seriesDeleteIds, seriesDeleteSummary, type SeriesRow } from './seriesDelete';

const rows: SeriesRow[] = [1, 2, 3, 4, 5].map((n) => ({
  id: `p${n}`, date: `2026-0${n}-10`, installment_number: n, status: n <= 2 ? 'pago' : 'pendente',
}));

describe('Excluir lançamento recorrente', () => {
  it('"só este" apaga apenas o lançamento escolhido', () => {
    assert.deepEqual(seriesDeleteIds(rows, rows[2], 'one'), ['p3']);
  });

  it('"este e os próximos" preserva os meses anteriores', () => {
    assert.deepEqual(seriesDeleteIds(rows, rows[2], 'following').sort(), ['p3', 'p4', 'p5']);
  });

  it('"todos" apaga a série inteira', () => {
    assert.deepEqual(seriesDeleteIds(rows, rows[2], 'all').sort(), ['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  it('sem número de parcela, usa a data para saber quais são os próximos', () => {
    const noNumber = rows.map((r) => ({ ...r, installment_number: null }));
    assert.deepEqual(seriesDeleteIds(noNumber, noNumber[3], 'following').sort(), ['p4', 'p5']);
  });

  it('avisa quantos já pagos entram em cada opção', () => {
    const s = seriesDeleteSummary(rows, rows[1]);
    assert.deepEqual(s.following, { total: 4, paid: 1 });
    assert.deepEqual(s.all, { total: 5, paid: 2 });
  });
});
