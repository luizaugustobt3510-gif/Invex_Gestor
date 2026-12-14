import { supabase } from '@/integrations/supabase/client';
import { DietMeal, buildDietLogRows, hhmm, sortMeals } from '@/lib/fitness/diet';

/** Refeições da dieta do usuário, em ordem de horário. */
export async function fetchDietMeals(userId: string): Promise<DietMeal[]> {
  const { data, error } = await supabase
    .from('fitness_diet_meals')
    .select('id, nome, horario, fitness_diet_items(alimento, quantidade_g, calorias, proteinas, carboidratos, gorduras, fibras, created_at)')
    .eq('user_id', userId);
  if (error) throw error;
  return sortMeals((data || []).map((m: any) => ({
    id: m.id,
    nome: m.nome,
    horario: hhmm(m.horario),
    items: [...(m.fitness_diet_items || [])].sort((a: any, b: any) =>
      String(a.created_at).localeCompare(String(b.created_at)) || String(a.alimento).localeCompare(String(b.alimento))),
  })));
}

/** Marca (lança os alimentos no dia) ou desmarca (remove) uma refeição da dieta. */
export async function setDietMealDone(meal: DietMeal, userId: string, date: string, done: boolean) {
  const { error: delErr } = await supabase.from('fitness_meal_logs').delete()
    .eq('user_id', userId).eq('log_date', date).eq('diet_meal_id', meal.id);
  if (delErr) throw delErr;
  if (!done) return;
  const { error } = await supabase.from('fitness_meal_logs').insert(buildDietLogRows(meal, userId, date));
  if (error) throw error;
}
