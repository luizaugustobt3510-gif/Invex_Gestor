/** Regras da tela "Hoje" do Invex Fitness: treino do dia e semana corrente. */
export interface TodayWorkout {
  id: string;
  nome: string;
  grupo_muscular?: string | null;
  dias_semana?: number[] | null;
  expires_at?: string | null;
}

const isExpired = (w: TodayWorkout, now: Date) => !!w.expires_at && new Date(w.expires_at).getTime() < now.getTime();

/** Ficha marcada para o dia da semana de hoje (0 = domingo); fichas expiradas não contam. */
export function pickTodayWorkout<T extends TodayWorkout>(workouts: T[], now = new Date()): T | null {
  const dia = now.getDay();
  return workouts.find(w => !isExpired(w, now) && (w.dias_semana || []).includes(dia)) ?? null;
}

/** Datas (AAAA-MM-DD) de segunda a domingo da semana que contém `today`. */
export function weekDates(today: string): string[] {
  const d = new Date(`${today}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7; // segunda = 0
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d);
    x.setUTCDate(d.getUTCDate() - offset + i);
    return x.toISOString().slice(0, 10);
  });
}

export const saudacao = (hora: number) => (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite');
