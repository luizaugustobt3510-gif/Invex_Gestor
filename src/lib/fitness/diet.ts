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

/** Dia de hoje (AAAA-MM-DD) no horário do aparelho, para a refeição da noite não cair no dia seguinte. */
export function localDateIso(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const minutesOf = (horario: string) => {
  const [h, m] = hhmm(horario).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Até quantos minutos depois do horário a refeição ainda aparece como "agora". */
export const MEAL_TOLERANCE_MIN = 60;

export type MealWhen = 'depois' | 'agora' | 'atrasada';
export interface NextMeal<T> { meal: T; when: MealWhen; diffMin: number }

/**
 * Refeição do lembrete: entre as ainda não realizadas, a de horário mais próximo de agora
 * (no empate, a que ainda vai acontecer). Sem pendentes, nada.
 */
export function pickNextMeal<T extends { id: string; horario: string }>(
  meals: T[], doneIds: Iterable<string>, nowMin: number,
): NextMeal<T> | null {
  const done = new Set(doneIds);
  const pending = sortMeals(meals).filter(m => !done.has(m.id));
  if (pending.length === 0) return null;
  const meal = pending.reduce((best, m) =>
    Math.abs(minutesOf(m.horario) - nowMin) <= Math.abs(minutesOf(best.horario) - nowMin) ? m : best);
  const diffMin = minutesOf(meal.horario) - nowMin;
  const when: MealWhen = diffMin > 15 ? 'depois' : diffMin >= -MEAL_TOLERANCE_MIN ? 'agora' : 'atrasada';
  return { meal, when, diffMin };
}

export function mealWhenLabel(n: { when: MealWhen; diffMin: number }): string {
  if (n.when === 'agora') return 'agora';
  if (n.when === 'atrasada') return 'atrasada';
  const h = Math.floor(n.diffMin / 60), m = n.diffMin % 60;
  return h === 0 ? `em ${m} min` : m === 0 ? `em ${h}h` : `em ${h}h${String(m).padStart(2, '0')}`;
}
