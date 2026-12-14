import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { pickTodayWorkout, weekDates, saudacao } from './today';

describe('tela Hoje do Fitness', () => {
  const seg = new Date(2026, 11, 14, 10); // segunda-feira
  it('escolhe a ficha marcada para o dia da semana', () => {
    const fichas = [
      { id: 'a', nome: 'Peito', dias_semana: [2, 4] },
      { id: 'b', nome: 'Costas', dias_semana: [1, 3] },
    ];
    assert.equal(pickTodayWorkout(fichas, seg)?.id, 'b');
  });
  it('ignora ficha expirada e devolve nada em dia livre', () => {
    const fichas = [{ id: 'a', nome: 'Peito', dias_semana: [1], expires_at: '2026-12-01T00:00:00Z' }];
    assert.equal(pickTodayWorkout(fichas, seg), null);
    assert.equal(pickTodayWorkout([{ id: 'c', nome: 'Pernas', dias_semana: [5] }], seg), null);
    assert.equal(pickTodayWorkout([{ id: 'd', nome: 'Sem dia', dias_semana: null }], seg), null);
  });
  it('monta a semana de segunda a domingo', () => {
    assert.deepEqual(weekDates('2026-12-16'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    assert.equal(weekDates('2026-12-20')[0], '2026-12-14');
  });
  it('cumprimenta conforme a hora', () => {
    assert.equal(saudacao(8), 'Bom dia');
    assert.equal(saudacao(14), 'Boa tarde');
    assert.equal(saudacao(20), 'Boa noite');
  });
});
