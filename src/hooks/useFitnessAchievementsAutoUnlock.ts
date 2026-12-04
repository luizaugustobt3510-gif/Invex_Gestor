import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFitnessProfile } from './useFitnessProfile';
import { useFitnessDailyLog } from './useFitnessDailyLog';
import { useFitnessTodayMeals } from './useFitnessTodayMeals';
import { toast } from 'sonner';

/**
 * Verifica condições e desbloqueia conquistas automaticamente.
 * Roda quando perfil/log do dia/refeições mudam.
 */
export function useFitnessAchievementsAutoUnlock() {
  const { profile, reload } = useFitnessProfile();
  const { log } = useFitnessDailyLog();
  const { totals } = useFitnessTodayMeals();

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // O servidor confere os registros e concede as medalhas e o XP delas
      const { data, error } = await supabase.rpc('fitness_claim_achievements');
      if (error || !data) return;
      const res = data as { count?: number; bonus?: number };
      if ((res.count || 0) > 0) {
        toast.success(`🏆 ${res.count} conquista(s) desbloqueada(s)! +${res.bonus || 0} XP`);
        await reload();
      }
    })().catch(() => { /* silencia */ });
  }, [profile?.id, profile?.xp, profile?.streak_dias, profile?.peso_atual, log?.id, log?.agua_ml, log?.humor, log?.sono_horas, log?.treino_feito, totals.refeicoes]);
}
