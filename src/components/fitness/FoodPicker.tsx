import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { FOODS, Food, Macros, calcMacros } from '@/lib/fitness/foods';

export interface PickedFood extends Macros {
  alimento: string;
  quantidade_g: number;
}

const inputCls =
  'w-full bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-2.5 text-base focus:outline-none focus:border-cyan-400';

const num = (v: string) => parseFloat((v || '').replace(',', '.'));

/** Busca um alimento da lista (ou cadastra outro com valores por 100 g) e informa a quantidade. */
export function FoodPicker({ onAdd, saving, addLabel, onPendingChange }: {
  onAdd: (item: PickedFood) => Promise<boolean> | boolean;
  saving?: boolean;
  addLabel: string;
  /** Alimento escolhido mas ainda não incluído (para quem salva sem tocar em incluir). */
  onPendingChange?: (item: PickedFood | null) => void;
}) {
  const [busca, setBusca] = useState('');
  const [foodSel, setFoodSel] = useState<Food | null>(null);
  const [qtd, setQtd] = useState('100');
  const [custom, setCustom] = useState(false);
  const [c, setC] = useState({ nome: '', kcal: '', prot: '', carb: '', gord: '' });

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return FOODS.slice(0, 8);
    return FOODS.filter(f => f.nome.toLowerCase().includes(q)).slice(0, 10);
  }, [busca]);

  const preview = useMemo(() => {
    if (!foodSel) return null;
    const g = num(qtd);
    if (!Number.isFinite(g) || g <= 0) return null;
    return calcMacros(foodSel, g);
  }, [foodSel, qtd]);

  const pendingCb = useRef(onPendingChange);
  pendingCb.current = onPendingChange;
  useEffect(() => {
    const g = num(qtd);
    pendingCb.current?.(foodSel && preview && g <= 5000 ? { alimento: foodSel.nome, quantidade_g: g, ...preview } : null);
  }, [foodSel, preview, qtd]);

  const usarCustom = () => {
    const nome = c.nome.trim();
    const kcal = num(c.kcal);
    if (!nome) return toast.error('Informe o nome do alimento');
    if (nome.length > 80) return toast.error('Nome muito longo');
    if (!Number.isFinite(kcal) || kcal < 0 || kcal > 1000) return toast.error('Informe as calorias em 100 g');
    const opt = (v: string) => {
      const n = num(v);
      return Number.isFinite(n) && n >= 0 && n <= 100 ? n : 0;
    };
    setFoodSel({ nome, kcal, prot: opt(c.prot), carb: opt(c.carb), gord: opt(c.gord), fibra: 0 });
    setCustom(false);
  };

  const add = async () => {
    if (!foodSel) return;
    const g = num(qtd);
    if (!Number.isFinite(g) || g <= 0 || g > 5000) return toast.error('Informe a quantidade em gramas');
    const ok = await onAdd({ alimento: foodSel.nome, quantidade_g: g, ...calcMacros(foodSel, g) });
    if (ok) {
      setFoodSel(null);
      setBusca('');
      setQtd('100');
      setC({ nome: '', kcal: '', prot: '', carb: '', gord: '' });
    }
  };

  if (foodSel) {
    return (
      <div className="rounded-xl bg-cyan-500/5 border border-cyan-400/30 p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-sm font-bold text-cyan-100 min-w-0 truncate">{foodSel.nome}</p>
          <button type="button" onClick={() => setFoodSel(null)} className="text-xs text-slate-400 underline shrink-0 py-1">trocar</button>
        </div>
        <label className="text-[11px] text-slate-400" htmlFor="food-qtd">Quantidade (gramas)</label>
        <input id="food-qtd" type="number" inputMode="decimal" value={qtd} onChange={e => setQtd(e.target.value)}
          className={`${inputCls} mt-1`} placeholder="100" />
        {preview && (
          <div className="grid grid-cols-4 gap-1.5 mt-2 text-center">
            {[[preview.calorias, 'kcal'], [`${preview.proteinas}g`, 'prot'], [`${preview.carboidratos}g`, 'carb'], [`${preview.gorduras}g`, 'gord']].map(([v, l]) => (
              <div key={l} className="rounded-lg bg-slate-900/60 border border-slate-700/40 py-1">
                <div className="text-xs font-bold">{v}</div>
                <div className="text-[9px] text-slate-500">{l}</div>
              </div>
            ))}
          </div>
        )}
        <button type="button" onClick={add} disabled={saving}
          className="w-full mt-3 rounded-xl py-3 text-sm font-bold fit-cta fit-press disabled:opacity-60">
          {saving ? 'Salvando...' : addLabel}
        </button>
      </div>
    );
  }

  if (custom) {
    const field = (key: keyof typeof c, label: string) => (
      <div>
        <label className="text-[11px] text-slate-400" htmlFor={`cf-${key}`}>{label}</label>
        <input id={`cf-${key}`} type="number" inputMode="decimal" value={c[key]}
          onChange={e => setC(p => ({ ...p, [key]: e.target.value }))} className={`${inputCls} mt-1`} placeholder="0" />
      </div>
    );
    return (
      <div className="rounded-xl bg-slate-900/40 border border-slate-700/40 p-3 space-y-2">
        <p className="text-sm font-bold">Outro alimento</p>
        <div>
          <label className="text-[11px] text-slate-400" htmlFor="cf-nome">Nome</label>
          <input id="cf-nome" value={c.nome} maxLength={80} onChange={e => setC(p => ({ ...p, nome: e.target.value }))}
            className={`${inputCls} mt-1`} placeholder="Ex: Cuscuz com ovo" />
        </div>
        <p className="text-[11px] text-slate-500">Valores a cada 100 g (veja no rótulo)</p>
        <div className="grid grid-cols-2 gap-2">
          {field('kcal', 'Calorias (kcal)')}
          {field('prot', 'Proteínas (g)')}
          {field('carb', 'Carboidratos (g)')}
          {field('gord', 'Gorduras (g)')}
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={() => setCustom(false)} className="flex-1 rounded-xl py-2.5 text-sm font-semibold border border-slate-700/60 text-slate-300">Voltar</button>
          <button type="button" onClick={usarCustom} className="flex-1 rounded-xl py-2.5 text-sm font-bold fit-cta fit-press">Continuar</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="relative mb-2">
        <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-500" />
        <input value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar alimento"
          placeholder="Buscar alimento (ex: arroz, frango...)" className={`${inputCls} pl-9`} />
      </div>
      <div className="max-h-48 overflow-y-auto space-y-1 mb-2">
        {filtered.map(f => (
          <button type="button" key={f.nome} onClick={() => setFoodSel(f)}
            className="w-full text-left px-3 py-2.5 rounded-lg bg-slate-900/40 border border-slate-700/40 hover:border-cyan-400/40 text-xs flex justify-between items-center gap-2">
            <span className="font-medium">{f.nome}</span>
            <span className="text-slate-400 text-[10px] shrink-0">{f.kcal} kcal/100g</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="text-[11px] text-slate-500 text-center py-3">Nenhum alimento encontrado</p>}
      </div>
      <button type="button" onClick={() => { setC(p => ({ ...p, nome: busca.trim() })); setCustom(true); }}
        className="w-full rounded-xl py-2.5 text-xs font-semibold border border-dashed border-slate-600/70 text-slate-300">
        Não achou? Adicionar outro alimento
      </button>
    </div>
  );
}
