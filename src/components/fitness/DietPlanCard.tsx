import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ClipboardList, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { FitnessCard } from '@/components/fitness/FitnessCard';
import { FitnessPopup } from '@/components/fitness/FitnessPopup';
import { FoodPicker } from '@/components/fitness/FoodPicker';
import { DietItem, DietMeal, buildDietLogRows, hhmm, isMealDone, sortMeals, sumMacros } from '@/lib/fitness/diet';

const SUGESTOES = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Pré-treino', 'Jantar', 'Ceia'];
const inputCls =
  'w-full bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-2.5 text-base focus:outline-none focus:border-cyan-400';

interface Draft { id: string | null; nome: string; horario: string; items: DietItem[] }

/** Dieta do usuário: refeições com horário; marcar como realizada lança os alimentos no dia. */
export function DietPlanCard({ todayLogs, today, onChanged }: {
  todayLogs: { diet_meal_id?: string | null }[];
  today: string;
  onChanged: () => void;
}) {
  const [meals, setMeals] = useState<DietMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('fitness_diet_meals')
      .select('id, nome, horario, fitness_diet_items(alimento, quantidade_g, calorias, proteinas, carboidratos, gorduras, fibras, created_at)')
      .eq('user_id', user.id);
    if (error) toast.error('Não foi possível carregar sua dieta');
    setMeals(sortMeals((data || []).map((m: any) => ({
      id: m.id,
      nome: m.nome,
      horario: hhmm(m.horario),
      items: [...(m.fitness_diet_items || [])].sort((a: any, b: any) => String(a.created_at).localeCompare(String(b.created_at))),
    }))));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const feitas = meals.filter(m => isMealDone(m.id, todayLogs)).length;
  const planejado = useMemo(() => sumMacros(meals.flatMap(m => m.items)), [meals]);

  const toggle = async (meal: DietMeal) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return toast.error('Sessão expirada');
    setBusy(meal.id);
    try {
      if (isMealDone(meal.id, todayLogs)) {
        const { error } = await supabase.from('fitness_meal_logs').delete()
          .eq('user_id', user.id).eq('log_date', today).eq('diet_meal_id', meal.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('fitness_meal_logs').insert(buildDietLogRows(meal, user.id, today));
        if (error) throw error;
        toast.success(`${meal.nome} realizada`);
      }
      onChanged();
    } catch (e: any) {
      toast.error(e.message || 'Erro ao salvar');
    } finally {
      setBusy(null);
    }
  };

  const salvar = async () => {
    if (!draft) return;
    const nome = draft.nome.trim();
    if (!nome) return toast.error('Dê um nome para a refeição');
    if (!/^\d{2}:\d{2}$/.test(draft.horario)) return toast.error('Informe o horário');
    if (draft.items.length === 0) return toast.error('Adicione pelo menos um alimento');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return toast.error('Sessão expirada');
    setSaving(true);
    try {
      let mealId = draft.id;
      if (mealId) {
        const { error } = await supabase.from('fitness_diet_meals').update({ nome, horario: draft.horario }).eq('id', mealId);
        if (error) throw error;
        const { error: delErr } = await supabase.from('fitness_diet_items').delete().eq('meal_id', mealId);
        if (delErr) throw delErr;
      } else {
        const { data, error } = await supabase.from('fitness_diet_meals')
          .insert({ user_id: user.id, nome, horario: draft.horario }).select('id').single();
        if (error) throw error;
        mealId = data.id;
      }
      const { error: itErr } = await supabase.from('fitness_diet_items').insert(
        draft.items.map(it => ({
          meal_id: mealId as string, user_id: user.id, alimento: it.alimento, quantidade_g: it.quantidade_g,
          calorias: it.calorias, proteinas: it.proteinas, carboidratos: it.carboidratos, gorduras: it.gorduras, fibras: it.fibras,
        })),
      );
      if (itErr) throw itErr;
      toast.success('Dieta salva');
      setDraft(null);
      load();
    } catch (e: any) {
      toast.error(e.message || 'Erro ao salvar a dieta');
    } finally {
      setSaving(false);
    }
  };

  const excluirRefeicao = async () => {
    if (!draft?.id) return;
    setSaving(true);
    const { error } = await supabase.from('fitness_diet_meals').delete().eq('id', draft.id);
    setSaving(false);
    if (error) return toast.error('Erro ao excluir');
    toast.success('Refeição removida da dieta');
    setDraft(null);
    load();
    onChanged();
  };

  const draftTotal = draft ? sumMacros(draft.items) : null;

  return (
    <>
      <FitnessCard className="mb-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-bold">Minha dieta</h2>
          </div>
          <button type="button" onClick={() => setDraft({ id: null, nome: '', horario: '', items: [] })}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-cyan-500/15 border border-cyan-400/50 text-cyan-200">
            <Plus className="w-3.5 h-3.5" /> Refeição
          </button>
        </div>

        {loading ? (
          <p className="text-[11px] text-slate-500 py-2">Carregando...</p>
        ) : meals.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            Monte sua dieta com as refeições e os horários. Depois é só marcar cada uma como realizada que as calorias entram no dia.
          </p>
        ) : (
          <>
            <p className="text-[11px] text-slate-400 mb-3">
              {feitas} de {meals.length} realizadas hoje · plano: {planejado.calorias} kcal · P {Math.round(planejado.proteinas)}g · C {Math.round(planejado.carboidratos)}g · G {Math.round(planejado.gorduras)}g
            </p>
            <ul className="space-y-2">
              {meals.map(m => {
                const done = isMealDone(m.id, todayLogs);
                const t = sumMacros(m.items);
                return (
                  <li key={m.id} className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${done ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-slate-900/40 border-slate-700/40'}`}>
                    <button type="button" onClick={() => toggle(m)} disabled={busy === m.id} aria-pressed={done}
                      aria-label={done ? `Desmarcar ${m.nome}` : `Marcar ${m.nome} como realizada`}
                      className={`w-11 h-11 shrink-0 rounded-full border-2 flex items-center justify-center transition disabled:opacity-50 ${done ? 'bg-emerald-500 border-emerald-400 text-white' : 'border-slate-500 text-transparent'}`}>
                      <Check className="w-5 h-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 text-[11px] font-bold text-cyan-200 shrink-0"><Clock className="w-3 h-3" />{m.horario}</span>
                        <span className="text-sm font-bold truncate">{m.nome}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">{m.items.map(i => `${i.alimento} ${Number(i.quantidade_g)}g`).join(' · ')}</p>
                      <p className="text-[10px] text-slate-500">{t.calorias} kcal · P {Math.round(t.proteinas)}g · C {Math.round(t.carboidratos)}g · G {Math.round(t.gorduras)}g</p>
                    </div>
                    <button type="button" onClick={() => setDraft({ id: m.id, nome: m.nome, horario: m.horario, items: m.items })}
                      aria-label={`Editar ${m.nome}`} className="p-2.5 rounded-lg text-slate-400 hover:bg-slate-700/30 shrink-0">
                      <Pencil className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </FitnessCard>

      <FitnessPopup open={!!draft} onOpenChange={o => { if (!o) setDraft(null); }} title={draft?.id ? 'Editar refeição da dieta' : 'Nova refeição da dieta'}>
        {draft && (
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <div className="min-w-0">
                <label className="text-[11px] text-slate-400" htmlFor="diet-nome">Refeição</label>
                <input id="diet-nome" value={draft.nome} maxLength={60} onChange={e => setDraft({ ...draft, nome: e.target.value })}
                  className={`${inputCls} mt-1`} placeholder="Ex: Almoço" />
              </div>
              <div>
                <label className="text-[11px] text-slate-400" htmlFor="diet-hora">Horário</label>
                <input id="diet-hora" type="time" value={draft.horario} onChange={e => setDraft({ ...draft, horario: e.target.value })}
                  className={`${inputCls} mt-1`} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGESTOES.map(s => (
                <button type="button" key={s} onClick={() => setDraft({ ...draft, nome: s })}
                  className={`rounded-full px-2.5 py-1 text-[11px] border ${draft.nome === s ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200' : 'border-slate-700/60 text-slate-400'}`}>
                  {s}
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-bold mb-1.5">Alimentos {draftTotal && draft.items.length > 0 && <span className="font-normal text-slate-400">· {draftTotal.calorias} kcal</span>}</p>
              {draft.items.length === 0 ? (
                <p className="text-[11px] text-slate-500">Nenhum alimento ainda. Busque abaixo para adicionar.</p>
              ) : (
                <ul className="space-y-1.5">
                  {draft.items.map((it, i) => (
                    <li key={`${it.alimento}-${i}`} className="flex items-center justify-between gap-2 text-xs bg-slate-900/40 border border-slate-700/40 rounded-lg px-2.5 py-1.5">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{it.alimento}</p>
                        <p className="text-[10px] text-slate-400">{Number(it.quantidade_g)}g · {Math.round(Number(it.calorias))} kcal</p>
                      </div>
                      <button type="button" aria-label={`Remover ${it.alimento}`}
                        onClick={() => setDraft({ ...draft, items: draft.items.filter((_, idx) => idx !== i) })}
                        className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <FoodPicker addLabel="Incluir na refeição"
              onAdd={item => { setDraft(d => (d ? { ...d, items: [...d.items, item] } : d)); return true; }} />

            <div className="flex gap-2 pt-1">
              {draft.id && (
                <button type="button" onClick={excluirRefeicao} disabled={saving}
                  className="rounded-xl px-3 py-3 text-sm font-semibold border border-rose-400/50 text-rose-300 disabled:opacity-60">
                  Excluir
                </button>
              )}
              <button type="button" onClick={salvar} disabled={saving}
                className="flex-1 rounded-xl py-3 text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-fuchsia-500 disabled:opacity-60">
                {saving ? 'Salvando...' : 'Salvar refeição'}
              </button>
            </div>
          </div>
        )}
      </FitnessPopup>
    </>
  );
}
