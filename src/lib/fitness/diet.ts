import type { Macros } from './foods';

export interface DietItem extends Macros {
  alimento: string;
  quantidade_g: number;
}

export interface DietMeal {
  id: string;
  nome: string;
  /** "HH:MM" (o banco devolve "HH:MM:SS") */
  horario: string;
  items: DietItem[];
}

export type RefeicaoId = 'cafe' | 'almoco' | 'lanche' | 'jantar';

export const hhmm = (horario: string) => (horario || '').slice(0, 5);

/** Em qual bloco do dia a refeição da dieta entra no registro, pelo horário. */
export function refeicaoFromHorario(horario: string): RefeicaoId {
  const [h, m] = hhmm(horario).split(':').map(Number);
  const min = (h || 0) * 60 + (m || 0);
  if (min < 4 * 60) return 'jantar';
  if (min < 10 * 60 + 30) return 'cafe';
  if (min < 15 * 60) return 'almoco';
  if (min < 18 * 60 + 30) return 'lanche';
  return 'jantar';
}

export function sumMacros(items: Partial<Macros>[]): Macros {
  const t = items.reduce<Macros>(
    (acc, r) => ({
      calorias: acc.calorias + Number(r.calorias || 0),
      proteinas: acc.proteinas + Number(r.proteinas || 0),
      carboidratos: acc.carboidratos + Number(r.carboidratos || 0),
      gorduras: acc.gorduras + Number(r.gorduras || 0),
      fibras: acc.fibras + Number(r.fibras || 0),
    }),
    { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0, fibras: 0 },
  );
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    calorias: Math.round(t.calorias),
    proteinas: r1(t.proteinas),
    carboidratos: r1(t.carboidratos),
    gorduras: r1(t.gorduras),
    fibras: r1(t.fibras),
  };
}

export const sortMeals = <T extends { horario: string }>(meals: T[]) =>
  [...meals].sort((a, b) => hhmm(a.horario).localeCompare(hhmm(b.horario)));

/** Registros do dia criados ao marcar uma refeição da dieta como realizada. */
export function buildDietLogRows(meal: DietMeal, userId: string, date: string) {
  const refeicao = refeicaoFromHorario(meal.horario);
  return meal.items.map(it => ({
    user_id: userId,
    log_date: date,
    refeicao,
    diet_meal_id: meal.id,
    alimento: it.alimento,
    quantidade_g: Number(it.quantidade_g),
    calorias: Number(it.calorias),
    proteinas: Number(it.proteinas),
    carboidratos: Number(it.carboidratos),
    gorduras: Number(it.gorduras),
    fibras: Number(it.fibras),
  }));
}

export const isMealDone = (mealId: string, logs: { diet_meal_id?: string | null }[]) =>
  logs.some(l => l.diet_meal_id === mealId);
