import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FitnessLayout } from '@/components/fitness/FitnessLayout';
import { FitnessCard } from '@/components/fitness/FitnessCard';
import { useFitnessProfile } from '@/hooks/useFitnessProfile';
import { supabase } from '@/integrations/supabase/client';
import { Apple, Flame, ChevronRight, Plus, Trash2, Coffee, Utensils, Salad, Cookie } from 'lucide-react';
import { FoodPicker, PickedFood } from '@/components/fitness/FoodPicker';
import { DietPlanCard } from '@/components/fitness/DietPlanCard';
import { toast } from 'sonner';



const REFEICOES = [
  { id: 'cafe', label: 'Café da manhã', icon: Coffee, color: 'text-amber-300' },
  { id: 'almoco', label: 'Almoço', icon: Utensils, color: 'text-orange-300' },
  { id: 'lanche', label: 'Lanche', icon: Cookie, color: 'text-pink-300' },
  { id: 'jantar', label: 'Jantar', icon: Salad, color: 'text-emerald-300' },
];

interface MealRow {
  id: string;
  log_date: string;
  refeicao: string;
  alimento: string;
  quantidade_g: number;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
  fibras: number;
  diet_meal_id?: string | null;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

const FitnessAlimentacao = () => {
  const { profile } = useFitnessProfile();
  const [rows, setRows] = useState<MealRow[]>([]);
  const [refeicao, setRefeicao] = useState('cafe');
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState<{ calorias: number; proteinas: number; carboidratos: number; gorduras: number } | null>(null);

  const fetchRows = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('fitness_meal_logs' as any)
      .select('*')
      .eq('user_id', user.id)
      .eq('log_date', todayStr())
      .order('created_at', { ascending: true });
    setRows((data as any) || []);
  };

  const fetchMeta = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('fitness_emagrecimento_logs' as any)
      .select('calorias, proteinas, carboidratos, gorduras')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) setMeta(data as any);
  };

  useEffect(() => { fetchRows(); fetchMeta(); }, []);

  const adicionar = async (item: PickedFood) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error('Sessão expirada'); return false; }
    setSaving(true);
    try {
      const { error } = await supabase.from('fitness_meal_logs' as any).insert({
        user_id: user.id,
        log_date: todayStr(),
        refeicao,
        ...item,
      });
      if (error) throw error;
      toast.success('Alimento registrado');
      fetchRows();
      return true;
    } catch (e: any) {
      toast.error(e.message || 'Erro ao salvar');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const excluir = async (id: string) => {
    const { error } = await supabase.from('fitness_meal_logs' as any).delete().eq('id', id);
    if (error) return toast.error('Erro ao excluir');
    setRows(r => r.filter(x => x.id !== id));
  };

  // Totais
  const totais = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        calorias: acc.calorias + Number(r.calorias || 0),
        proteinas: acc.proteinas + Number(r.proteinas || 0),
        carboidratos: acc.carboidratos + Number(r.carboidratos || 0),
        gorduras: acc.gorduras + Number(r.gorduras || 0),
        fibras: acc.fibras + Number(r.fibras || 0),
      }),
      { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0, fibras: 0 }
    );
  }, [rows]);

  const grupos = useMemo(() => {
    const map: Record<string, MealRow[]> = {};
    REFEICOES.forEach(r => (map[r.id] = []));
    rows.forEach(r => { (map[r.refeicao] ||= []).push(r); });
    return map;
  }, [rows]);

  const pct = (v: number, t?: number) => (t && t > 0 ? Math.min(100, (v / t) * 100) : 0);

  return (
    <FitnessLayout>
      <h1 className="text-2xl font-black mb-1">Alimentação</h1>
      <p className="text-sm text-slate-400 mb-4">Siga sua dieta, registre o que comeu e acompanhe calorias e macros do dia</p>

      <Link to="/fitness/emagrecimento" className="block mb-4">
        <FitnessCard glow="fuchsia" className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-fuchsia-500 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-bold">Processo de Emagrecimento</p>
            <p className="text-xs text-slate-400">
              {meta ? `Meta: ${meta.calorias} kcal · P ${meta.proteinas}g · C ${meta.carboidratos}g · G ${meta.gorduras}g` : 'Calcule sua estimativa inicial'}
            </p>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-500" />
        </FitnessCard>
      </Link>

      {/* Resumo do dia */}
      <FitnessCard className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Apple className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold">Resumo de hoje</h2>
          </div>
          <span className="text-[10px] text-slate-500">{new Date().toLocaleDateString('pt-BR')}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 mb-3">
          <Mini label="kcal" value={Math.round(totais.calorias)} meta={meta?.calorias} color="text-rose-400" />
          <Mini label="Prot" value={totais.proteinas.toFixed(0) + 'g'} meta={meta?.proteinas} color="text-cyan-300" />
          <Mini label="Carb" value={totais.carboidratos.toFixed(0) + 'g'} meta={meta?.carboidratos} color="text-amber-300" />
          <Mini label="Gord" value={totais.gorduras.toFixed(0) + 'g'} meta={meta?.gorduras} color="text-fuchsia-300" />
        </div>
        {meta && (
          <div className="space-y-1.5">
            <Bar label="Calorias" v={totais.calorias} t={meta.calorias} color="#f43f5e" />
            <Bar label="Proteínas" v={totais.proteinas} t={meta.proteinas} color="#22d3ee" />
            <Bar label="Carboidratos" v={totais.carboidratos} t={meta.carboidratos} color="#f59e0b" />
            <Bar label="Gorduras" v={totais.gorduras} t={meta.gorduras} color="#e879f9" />
          </div>
        )}
        {!meta && (
          <p className="text-[11px] text-slate-500 text-center mt-2">
            Faça sua estimativa em <Link to="/fitness/emagrecimento" className="text-fuchsia-300 underline">Processo de Emagrecimento</Link> para ver o comparativo com sua meta.
          </p>
        )}
      </FitnessCard>

      <DietPlanCard todayLogs={rows} today={todayStr()} onChanged={fetchRows} />

      {/* Adicionar refeição */}
      <FitnessCard className="mb-4">
        <h2 className="text-sm font-bold mb-3 flex items-center gap-2">
          <Plus className="w-4 h-4 text-cyan-300" /> Adicionar outro alimento
        </h2>

        {/* Seletor de refeição */}
        <div className="grid grid-cols-4 gap-1.5 mb-3">
          {REFEICOES.map(r => {
            const Icon = r.icon;
            const active = refeicao === r.id;
            return (
              <button
                key={r.id}
                onClick={() => setRefeicao(r.id)}
                className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[10px] font-semibold transition ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                    : 'bg-slate-900/40 border-slate-700/40 text-slate-400'
                }`}
              >
                <Icon className={`w-4 h-4 ${r.color}`} />
                {r.label}
              </button>
            );
          })}
        </div>

        <FoodPicker onAdd={adicionar} saving={saving} addLabel="Adicionar à refeição" />
      </FitnessCard>

      {/* Listagem por refeição */}
      <div className="space-y-3 mb-4">
        {REFEICOES.map(r => {
          const items = grupos[r.id] || [];
          const Icon = r.icon;
          const subtotal = items.reduce((a, x) => a + Number(x.calorias || 0), 0);
          return (
            <FitnessCard key={r.id}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${r.color}`} />
                  <span className="text-sm font-bold">{r.label}</span>
                </div>
                <span className="text-[11px] text-slate-400">{Math.round(subtotal)} kcal</span>
              </div>
              {items.length === 0 ? (
                <p className="text-[11px] text-slate-500">Nenhum alimento registrado.</p>
              ) : (
                <ul className="space-y-1.5">
                  {items.map(it => (
                    <li key={it.id} className="flex items-center justify-between text-xs bg-slate-900/40 border border-slate-700/40 rounded-lg px-2.5 py-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{it.alimento}{it.diet_meal_id && <span className="ml-1.5 text-[9px] font-semibold text-emerald-300">· dieta</span>}</p>
                        <p className="text-[10px] text-slate-400">
                          {it.quantidade_g}g · {Math.round(Number(it.calorias))} kcal · P {Number(it.proteinas).toFixed(0)}g · C {Number(it.carboidratos).toFixed(0)}g · G {Number(it.gorduras).toFixed(0)}g
                        </p>
                      </div>
                      <button
                        onClick={() => excluir(it.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 shrink-0"
                        aria-label="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </FitnessCard>
          );
        })}
      </div>
    </FitnessLayout>
  );
};

const Mini = ({ label, value, meta, color }: { label: string; value: string | number; meta?: number; color: string }) => (
  <div className="rounded-xl bg-slate-900/50 border border-slate-700/40 p-2 text-center">
    <div className={`text-lg font-black ${color}`}>{value}</div>
    <div className="text-[9px] text-slate-400 uppercase tracking-wide">{label}</div>
    {meta != null && meta > 0 && <div className="text-[9px] text-slate-500 mt-0.5">de {Math.round(meta)}</div>}
  </div>
);

const Bar = ({ label, v, t, color }: { label: string; v: number; t: number; color: string }) => {
  const pct = t > 0 ? Math.min(100, (v / t) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
        <span>{label}</span>
        <span>{Math.round(v)} / {Math.round(t)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800/60 overflow-hidden">
        <div className="h-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
};

const Pill = ({ v, l }: { v: string; l: string }) => (
  <div className="rounded-lg bg-slate-900/60 border border-slate-700/40 py-1">
    <div className="text-xs font-bold">{v}</div>
    <div className="text-[9px] text-slate-500">{l}</div>
  </div>
);

export default FitnessAlimentacao;
