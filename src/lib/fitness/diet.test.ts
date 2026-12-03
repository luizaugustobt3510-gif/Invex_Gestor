import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { buildDietLogRows, isMealDone, refeicaoFromHorario, sortMeals, sumMacros, DietMeal } from './diet';
import { calcMacros } from './foods';

const arroz = { nome: 'Arroz', kcal: 130, prot: 2.5, carb: 28, gord: 0.3, fibra: 0.4 };
const frango = { nome: 'Frango', kcal: 165, prot: 31, carb: 0, gord: 3.6, fibra: 0 };

const almoco: DietMeal = {
  id: 'm1',
  nome: 'Almoço',
  horario: '12:30:00',
  items: [
    { alimento: 'Arroz', quantidade_g: 200, ...calcMacros(arroz, 200) },
    { alimento: 'Frango', quantidade_g: 150, ...calcMacros(frango, 150) },
  ],
};

describe('dieta', () => {
  it('calcula os valores pela quantidade', () => {
    assert.deepEqual(calcMacros(arroz, 200), { calorias: 260, proteinas: 5, carboidratos: 56, gorduras: 0.6, fibras: 0.8 });
  });

  it('marcar como realizada registra todos os alimentos da refeição no dia', () => {
    const rows = buildDietLogRows(almoco, 'u1', '2026-12-03');
    assert.equal(rows.length, 2);
    assert.equal(rows.every(r => r.diet_meal_id === 'm1' && r.log_date === '2026-12-03' && r.user_id === 'u1' && r.refeicao === 'almoco'), true);
    assert.deepEqual(sumMacros(rows), { calorias: 508, proteinas: 51.5, carboidratos: 56, gorduras: 6, fibras: 0.8 });
  });

  it('refeição só conta como realizada quando há registro dela no dia', () => {
    assert.equal(isMealDone('m1', [{ diet_meal_id: null }, { diet_meal_id: 'm2' }]), false);
    assert.equal(isMealDone('m1', [{ diet_meal_id: 'm1' }]), true);
  });

  it('encaixa a refeição no período do dia pelo horário', () => {
    assert.equal(refeicaoFromHorario('07:00'), 'cafe');
    assert.equal(refeicaoFromHorario('12:30:00'), 'almoco');
    assert.equal(refeicaoFromHorario('16:00'), 'lanche');
    assert.equal(refeicaoFromHorario('20:00'), 'jantar');
    assert.equal(refeicaoFromHorario('23:30'), 'jantar');
  });

  it('ordena as refeições pelo horário', () => {
    assert.deepEqual(sortMeals([{ horario: '19:00:00' }, { horario: '07:30:00' }, { horario: '12:00' }]).map(m => m.horario), ['07:30:00', '12:00', '19:00:00']);
  });
});
