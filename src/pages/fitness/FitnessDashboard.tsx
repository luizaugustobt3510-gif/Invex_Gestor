import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Flame, Droplet, Moon, Smile, Dumbbell, Plus, Minus, Play, Check, ChevronRight, Utensils, CalendarDays } from 'lucide-react';
import { FitnessLayout } from '@/components/fitness/FitnessLayout';
import { FitnessCard } from '@/components/fitness/FitnessCard';
import { FitnessPopup } from '@/components/fitness/FitnessPopup';
import { XPBar } from '@/components/fitness/XPBar';
import { Button } from '@/components/ui/button';
import { useFitnessProfile } from '@/hooks/useFitnessProfile';
import { useFitnessDailyLog } from '@/hooks/useFitnessDailyLog';
import { useFitnessTodayMeals } from '@/hooks/useFitnessTodayMeals';
import { useFitnessAchievementsAutoUnlock } from '@/hooks/useFitnessAchievementsAutoUnlock';
import { readSession } from '@/hooks/useFitnessActiveSession';
import { supabase } from '@/integrations/supabase/client';
import { playSfx, celebrate } from '@/lib/fitnessFeedback';
import { getAvatar } from './avatars';
import { pickTodayWorkout, weekDates, saudacao, TodayWorkout } from '@/lib/fitness/today';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { fetchDietMeals, setDietMealDone } from '@/hooks/useFitnessDiet';
import { DietMeal, localDateIso, mealWhenLabel, pickNextMeal, sumMacros } from '@/lib/fitness/diet';

const HUMORES = ['😄', '🙂', '😐', '😞', '😤'];
const DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const DIAS_NOME = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const todayIso = () => new Date().toISOString().slice(0, 10);

interface WeekLog { data_treino: string; duracao_min: number | null; xp_ganho: number | null }

async function loadToday() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { workouts: [] as (TodayWorkout & { exercicios: number })[], logs: [] as WeekLog[] };
  const semana = weekDates(todayIso());
  const [{ data: ws, error: e1 }, { data: logs, error: e2 }] = await Promise.all([
    supabase.from('fitness_workouts').select('id, nome, grupo_muscular, dias_semana, expires_at')
      .eq('user_id', user.id).eq('ativo', true).order('created_at', { ascending: true }),
    supabase.from('fitness_workout_logs').select('data_treino, duracao_min, xp_ganho')
      .eq('user_id', user.id).gte('data_treino', semana[0]).order('created_at', { ascending: true }),
  ]);
  if (e1 || e2) throw e1 || e2;
  const ids = (ws || []).map(w => w.id);
  const counts = new Map<string, number>();
  if (ids.length) {
    const { data: exs } = await supabase.from('fitness_workout_exercises').select('workout_id').in('workout_id', ids);
    (exs || []).forEach(e => counts.set(e.workout_id, (counts.get(e.workout_id) || 0) + 1));
  }
  return {
    workouts: (ws || []).map(w => ({ ...(w as TodayWorkout), exercicios: counts.get(w.id) || 0 })),
    logs: (logs || []) as WeekLog[],
  };
}

const FitnessDashboard = () => {
  const navigate = useNavigate();
  const { profile, loading } = useFitnessProfile();
  const { log, upsertToday, loading: lLog } = useFitnessDailyLog();
  const { totals: mealTotals, meta: mealMeta, doneMealIds, reload: reloadMeals } = useFitnessTodayMeals();
  useFitnessAchievementsAutoUnlock();
  const { data: hoje } = useQuery({ queryKey: ['fitness-hoje'], queryFn: loadToday, staleTime: 0, gcTime: 0, refetchOnMount: 'always' });
  const { data: dieta, refetch: refetchDieta } = useQuery({
    queryKey: ['fitness-dieta'],
    queryFn: async (): Promise<DietMeal[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      return user ? fetchDietMeals(user.id) : [];
    },
    staleTime: 0, refetchOnMount: 'always',
  });
  const [agora, setAgora] = useState(() => new Date());
  const [marcando, setMarcando] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const [popup, setPopup] = useState<'water' | 'mood' | 'sleep' | null>(null);
  const [aiMsg, setAiMsg] = useState<string | null>(null);
  const [sonoLocal, setSonoLocal] = useState('');
  const sonoDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWaterDoneRef = useRef(false);
  const userAddedWaterRef = useRef(false);

  useEffect(() => {
    if (profile && !profile.onboarding_completo) navigate('/fitness/onboarding', { replace: true });
  }, [profile, navigate]);

  useEffect(() => {
    setSonoLocal(log?.sono_horas != null ? String(log.sono_horas) : '');
  }, [log?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recado do dia (opcional)
  useEffect(() => {
    if (!profile) return;
    const dias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    (async () => {
      try {
        const { data } = await supabase.functions.invoke('fitness-coach-message', {
          body: { nome: profile.nome, mascote: profile.mascote_nome, streak: profile.streak_dias, humor: log?.humor, diaSemana: dias[new Date().getDay()] },
        });
        if (data?.mensagem) setAiMsg(data.mensagem);
      } catch { /* recado é opcional */ }
    })();
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const agua = log?.agua_ml || 0;
  const aguaMeta = profile?.agua_meta_ml || 2500;
  const aguaCompleta = agua >= aguaMeta;
  useEffect(() => {
    if (aguaCompleta && !lastWaterDoneRef.current) {
      lastWaterDoneRef.current = true;
      if (userAddedWaterRef.current) celebrate();
    }
    if (!aguaCompleta) lastWaterDoneRef.current = false;
  }, [aguaCompleta]);

  const semana = useMemo(() => weekDates(todayIso()), []);
  const treinados = useMemo(() => new Set((hoje?.logs || []).map(l => l.data_treino)), [hoje?.logs]);

  if (loading || lLog || !profile) {
    return <FitnessLayout hideNav><div className="flex items-center justify-center py-24 text-muted-foreground">Carregando...</div></FitnessLayout>;
  }

  const nome = profile.nome.split(' ')[0];
  const hojeStr = todayIso();
  const sessao = readSession();
  const emAndamento = sessao && sessao.startedAt > 0 ? sessao : null;
  const logsHoje = (hoje?.logs || []).filter(l => l.data_treino === hojeStr);
  const feitoHoje = logsHoje[logsHoje.length - 1];
  const treinoHoje = hoje ? pickTodayWorkout(hoje.workouts) : null;
  const temFichas = !!hoje?.workouts.length;
  const metaSemana = profile.meta_freq_semanal || 0;
  const diasAgendados = new Set((hoje?.workouts || []).flatMap(w => w.dias_semana || []));

  const updateAgua = async (delta: number) => {
    playSfx('tap');
    userAddedWaterRef.current = true;
    await upsertToday({ agua_ml: Math.max(0, agua + delta) });
  };
  const onSonoChange = (v: string) => {
    setSonoLocal(v);
    if (sonoDebounce.current) clearTimeout(sonoDebounce.current);
    sonoDebounce.current = setTimeout(() => {
      const n = v ? parseFloat(v.replace(',', '.')) : null;
      upsertToday({ sono_horas: Number.isFinite(n as number) ? (n as number) : null });
    }, 700);
  };

  const metaSono = Number(profile.meta_sono_horas ?? 8);
  const sonoNum = sonoLocal ? parseFloat(sonoLocal.replace(',', '.')) : null;
  const sonoStatus = sonoNum == null || !Number.isFinite(sonoNum) ? null
    : sonoNum >= metaSono ? `+${(sonoNum - metaSono).toFixed(1)}h acima da meta`
    : `${(metaSono - sonoNum).toFixed(1)}h abaixo da meta`;
  const humorMsg: Record<string, string> = {
    '😄': 'Hoje é dia de quebrar recordes!', '🙂': 'Bem-estar leve, bora se mover.', '😐': 'Treino curto melhora o humor.',
    '😞': 'Cuida de você. Um alongamento já ajuda.', '😤': 'Canaliza essa energia no treino!',
  };
  const recado = aiMsg || (profile.streak_dias >= 3 ? `${profile.streak_dias} dias seguidos. Não pare agora.` : 'Um passo por dia já muda o jogo.');
  const calMeta = mealMeta?.calorias || 0;
  const calPct = calMeta ? Math.min(100, (mealTotals.calorias / calMeta) * 100) : 0;
  const aguaPct = Math.min(100, (agua / aguaMeta) * 100);
  const avatar = getAvatar(profile.avatar_id);
  const closePopup = (open: boolean) => { if (!open) setPopup(null); };
  const refeicoes = dieta || [];
  const proxima = pickNextMeal(refeicoes, doneMealIds, agora.getHours() * 60 + agora.getMinutes());
  const feitasDieta = refeicoes.filter(m => doneMealIds.includes(m.id)).length;
  const marcarRefeicao = async (meal: DietMeal) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return toast.error('Sessão expirada');
    setMarcando(true);
    try {
      await setDietMealDone(meal, user.id, localDateIso(), true);
      playSfx('tap');
      toast.success(`${meal.nome} realizada`);
      await reloadMeals();
    } catch (e: any) {
      toast.error(e.message || 'Não foi possível marcar a refeição');
      refetchDieta();
    } finally {
      setMarcando(false);
    }
  };

  return (
    <FitnessLayout hideActiveWorkout>
      <div className="fit-rise flex items-center gap-3 mb-5">
        <img src={avatar.src} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full bg-card border border-border object-contain" />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight truncate">{saudacao(new Date().getHours())}, {nome}</h1>
          <p className="text-sm text-muted-foreground line-clamp-2">{recado}</p>
        </div>
      </div>

      {/* 1. Treino de hoje */}
      <section aria-label="Treino de hoje" className="fit-rise mb-4">
        {emAndamento ? (
          <FitnessCard className="!p-5 border-primary/40">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Treino em andamento</p>
            <h2 className="text-2xl font-bold mt-1 break-words">{emAndamento.workoutNome}</h2>
            <p className="text-sm text-muted-foreground mt-1">{emAndamento.exercises.filter(e => e.feito).length} de {emAndamento.exercises.length} exercícios concluídos</p>
            <button onClick={() => navigate('/fitness/treinos')} className="fit-cta fit-press mt-4 w-full h-14 rounded-2xl font-bold flex items-center justify-center gap-2">
              <Play className="w-5 h-5" />Continuar treino
            </button>
          </FitnessCard>
        ) : feitoHoje ? (
          <FitnessCard className="!p-5 fit-ok-bg">
            <div className="flex items-center gap-3">
              <span className="fit-ok-fill h-12 w-12 shrink-0 rounded-full flex items-center justify-center"><Check className="w-6 h-6" /></span>
              <div className="min-w-0">
                <p className="fit-ok text-xs font-semibold uppercase tracking-widest">Treino de hoje concluído</p>
                <p className="text-xl font-bold tabular-nums mt-0.5">
                  {feitoHoje.duracao_min != null ? `${feitoHoje.duracao_min} min` : 'Feito'}
                  {feitoHoje.xp_ganho ? <span className="text-sm font-semibold text-muted-foreground"> · +{feitoHoje.xp_ganho} XP</span> : null}
                </p>
              </div>
            </div>
            <Link to="/fitness/treinos" className="fit-press mt-4 w-full h-12 rounded-2xl border border-border bg-background/40 font-semibold flex items-center justify-center gap-2">
              <Dumbbell className="w-4 h-4" />Treinar de novo
            </Link>
          </FitnessCard>
        ) : treinoHoje ? (
          <FitnessCard className="!p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Treino de hoje</p>
            <h2 className="text-2xl font-bold mt-1 break-words">{treinoHoje.nome}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {[treinoHoje.grupo_muscular, `${treinoHoje.exercicios} exercício${treinoHoje.exercicios === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
            </p>
            <button onClick={() => navigate('/fitness/treinos', { state: { iniciar: treinoHoje.id } })}
              className="fit-cta fit-press mt-4 w-full h-14 rounded-2xl font-bold flex items-center justify-center gap-2">
              <Play className="w-5 h-5" />Começar treino
            </button>
          </FitnessCard>
        ) : (
          <FitnessCard className="!p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{temFichas ? 'Dia livre' : 'Comece por aqui'}</p>
            <h2 className="text-2xl font-bold mt-1">{temFichas ? 'Nenhum treino marcado para hoje' : 'Monte sua primeira ficha'}</h2>
            <p className="text-sm text-muted-foreground mt-1">{temFichas ? 'Descanse ou escolha uma ficha para treinar mesmo assim.' : 'Crie uma ficha e marque os dias da semana para ela aparecer aqui.'}</p>
            <button onClick={() => navigate('/fitness/treinos')} className="fit-cta fit-press mt-4 w-full h-14 rounded-2xl font-bold flex items-center justify-center gap-2">
              <Dumbbell className="w-5 h-5" />{temFichas ? 'Escolher treino' : 'Criar ficha'}
            </button>
          </FitnessCard>
        )}
      </section>

      {/* Lembrete da dieta */}
      {refeicoes.length > 0 && (
        <section aria-label="Próxima refeição" className="fit-rise mb-4">
          {proxima ? (
            <FitnessCard className={cn('!p-4', proxima.when !== 'depois' && 'border-primary/40')}>
              <div className="flex items-center gap-3">
                <Link to="/fitness/alimentacao" className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Utensils className="w-4 h-4 text-primary shrink-0" />Próxima refeição
                    <span className={cn('font-bold', proxima.when === 'atrasada' ? 'text-destructive' : 'text-primary')}>· {mealWhenLabel(proxima)}</span>
                  </span>
                  <span className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-bold tabular-nums shrink-0">{proxima.meal.horario}</span>
                    <span className="text-base font-semibold truncate">{proxima.meal.nome}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground line-clamp-2 mt-0.5">
                    {proxima.meal.items.map(i => `${i.alimento} ${Number(i.quantidade_g)}g`).join(' · ')}
                  </span>
                  <span className="block text-xs text-muted-foreground tabular-nums mt-0.5">
                    {sumMacros(proxima.meal.items).calorias} kcal · {feitasDieta} de {refeicoes.length} feitas hoje
                  </span>
                </Link>
                <button onClick={() => marcarRefeicao(proxima.meal)} disabled={marcando} aria-label={`Marcar ${proxima.meal.nome} como realizada`}
                  className="fit-press h-14 px-4 shrink-0 rounded-2xl bg-primary/15 border border-primary/40 text-primary font-bold flex items-center gap-1.5 disabled:opacity-50">
                  <Check className="w-5 h-5" />Feito
                </button>
              </div>
            </FitnessCard>
          ) : (
            <Link to="/fitness/alimentacao" className="block">
              <FitnessCard className="fit-press !p-4 fit-ok-bg flex items-center gap-3">
                <span className="fit-ok-fill h-10 w-10 shrink-0 rounded-full flex items-center justify-center"><Check className="w-5 h-5" /></span>
                <span className="min-w-0">
                  <span className="fit-ok block text-xs font-semibold uppercase tracking-widest">Dieta de hoje concluída</span>
                  <span className="block text-sm text-muted-foreground">{refeicoes.length} de {refeicoes.length} refeições feitas</span>
                </span>
              </FitnessCard>
            </Link>
          )}
        </section>
      )}

      {/* 2. Metas do dia */}
      <section aria-label="Metas do dia" className="fit-rise grid grid-cols-2 gap-3 mb-4">
        <FitnessCard className="col-span-2 !p-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setPopup('water')} className="flex-1 min-w-0 text-left" aria-label="Abrir hidratação">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Droplet className="w-4 h-4 text-primary" />Água</span>
              <span className="block text-2xl font-bold tabular-nums mt-1">{agua.toLocaleString('pt-BR')}<span className="text-sm font-medium text-muted-foreground"> / {aguaMeta.toLocaleString('pt-BR')} ml</span></span>
            </button>
            <button onClick={() => updateAgua(250)} aria-label="Adicionar 250 ml de água"
              className="fit-press h-14 px-4 shrink-0 rounded-2xl bg-primary/15 border border-primary/40 text-primary font-bold flex items-center gap-1.5">
              <Plus className="w-5 h-5" />250 ml
            </button>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-3" role="progressbar" aria-label="Água de hoje" aria-valuemin={0} aria-valuemax={aguaMeta} aria-valuenow={agua}>
            <div className={cn('fit-bar h-full rounded-full', aguaCompleta ? 'fit-ok-fill' : 'bg-primary')} style={{ width: `${aguaPct}%` }} />
          </div>
        </FitnessCard>

        <Link to="/fitness/emagrecimento" className="col-span-2 block">
          <FitnessCard className="fit-press !p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Utensils className="w-4 h-4 text-primary" />Calorias</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold tabular-nums mt-1">
              {Math.round(mealTotals.calorias).toLocaleString('pt-BR')}
              <span className="text-sm font-medium text-muted-foreground"> {calMeta ? `/ ${calMeta.toLocaleString('pt-BR')} kcal` : 'kcal hoje'}</span>
            </p>
            {calMeta ? (
              <>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-3"><div className="fit-bar h-full rounded-full bg-primary" style={{ width: `${calPct}%` }} /></div>
                <p className="text-xs text-muted-foreground mt-2">
                  {mealTotals.calorias >= calMeta ? 'Meta do dia atingida' : `Faltam ${Math.round(calMeta - mealTotals.calorias).toLocaleString('pt-BR')} kcal`}
                </p>
              </>
            ) : <p className="text-xs text-muted-foreground mt-2">Calcule sua meta em Emagrecer para acompanhar aqui.</p>}
          </FitnessCard>
        </Link>

        <button onClick={() => setPopup('sleep')} className="text-left">
          <FitnessCard className="fit-press !p-4 h-full">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Moon className="w-4 h-4 text-primary" />Sono</span>
            <span className="block text-2xl font-bold tabular-nums mt-1">{log?.sono_horas != null ? `${log.sono_horas}h` : '—'}</span>
            <span className="block text-xs text-muted-foreground mt-0.5">{log?.sono_horas != null ? `meta ${metaSono}h` : 'Toque para registrar'}</span>
          </FitnessCard>
        </button>
        <button onClick={() => setPopup('mood')} className="text-left">
          <FitnessCard className="fit-press !p-4 h-full">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Smile className="w-4 h-4 text-primary" />Humor</span>
            <span className="block text-2xl font-bold mt-1">{log?.humor || '—'}</span>
            <span className="block text-xs text-muted-foreground mt-0.5">{log?.humor ? 'registrado hoje' : 'Toque para registrar'}</span>
          </FitnessCard>
        </button>
      </section>

      {/* 3. Consistência da semana */}
      <section aria-label="Consistência da semana" className="fit-rise">
        <FitnessCard className="!p-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold"><CalendarDays className="w-4 h-4 text-primary" />Esta semana</span>
            <span className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="tabular-nums">{treinados.size}{metaSemana ? `/${metaSemana}` : ''} treino{treinados.size === 1 && !metaSemana ? '' : 's'}</span>
              <span className="flex items-center gap-1 font-semibold text-foreground"><Flame className="w-4 h-4 text-primary" />{profile.streak_dias} dia{profile.streak_dias === 1 ? '' : 's'}</span>
            </span>
          </div>
          <ol className="grid grid-cols-7 gap-1">
            {semana.map((d, i) => {
              const feito = treinados.has(d);
              const ehHoje = d === hojeStr;
              const agendado = diasAgendados.has((i + 1) % 7);
              return (
                <li key={d} className="flex flex-col items-center gap-1.5" aria-label={`${DIAS_NOME[i]}: ${feito ? 'treino feito' : agendado ? 'treino marcado' : 'sem treino'}`}>
                  <span className={cn('h-10 w-10 rounded-full flex items-center justify-center border-2 transition-colors',
                    feito ? 'fit-ok-fill border-transparent' : ehHoje ? 'border-primary text-primary' : agendado && d > hojeStr ? 'border-dashed border-muted-foreground/50' : 'border-border')}>
                    {feito ? <Check className="w-5 h-5" /> : agendado && d >= hojeStr ? <Dumbbell className="w-4 h-4 opacity-70" /> : null}
                  </span>
                  <span className={cn('text-[11px] font-semibold', ehHoje ? 'text-primary' : 'text-muted-foreground')}>{DIAS[i]}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 pt-4 border-t border-border"><XPBar xp={profile.xp} /></div>
        </FitnessCard>
      </section>

      <FitnessPopup open={popup === 'water'} onOpenChange={closePopup} title="Hidratação">
        <p className="text-3xl font-bold tabular-nums">{agua.toLocaleString('pt-BR')}<span className="text-base font-medium text-muted-foreground"> / {aguaMeta.toLocaleString('pt-BR')} ml</span></p>
        <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="fit-bar h-full bg-primary" style={{ width: `${aguaPct}%` }} /></div>
        <div className="flex gap-2">
          <Button variant="outline" aria-label="Retirar 250 ml" onClick={() => updateAgua(-250)} className="flex-1 h-12"><Minus className="w-4 h-4" /></Button>
          <Button variant="outline" onClick={() => updateAgua(250)} className="flex-[2] h-12 font-semibold"><Plus className="w-4 h-4" />250 ml</Button>
        </div>
      </FitnessPopup>

      <FitnessPopup open={popup === 'mood'} onOpenChange={closePopup} title="Como você está hoje?">
        {log?.humor ? (
          <div className="rounded-xl bg-muted border border-border p-4 text-center">
            <div className="text-4xl mb-1">{log.humor}</div>
            <p className="text-sm">{humorMsg[log.humor]}</p>
            <p className="text-xs text-muted-foreground mt-2">Registrado · reseta amanhã</p>
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-2">
            {HUMORES.map(h => (
              <Button variant="outline" key={h} onClick={() => upsertToday({ humor: h })} className="h-14 rounded-xl text-2xl">{h}</Button>
            ))}
          </div>
        )}
      </FitnessPopup>

      <FitnessPopup open={popup === 'sleep'} onOpenChange={closePopup} title="Sono">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Quantas horas você dormiu?<span className="block text-xs">meta: {metaSono}h</span></p>
          {log?.sono_horas != null ? (
            <div className="text-right">
              <p className="text-2xl font-bold text-primary tabular-nums">{log.sono_horas}h</p>
              <p className="text-xs text-muted-foreground">reseta amanhã</p>
            </div>
          ) : (
            <input type="text" inputMode="decimal" aria-label="Horas de sono" value={sonoLocal} placeholder="0"
              onChange={e => onSonoChange(e.target.value.replace(/[^0-9.,]/g, ''))}
              className="w-24 h-12 rounded-xl bg-muted border border-border px-3 text-right font-bold focus:outline-none focus:border-primary" />
          )}
        </div>
        {sonoStatus && <p className="text-sm text-muted-foreground">{sonoStatus}</p>}
      </FitnessPopup>
    </FitnessLayout>
  );
};

export default FitnessDashboard;
