import { calcLevel } from '@/hooks/useFitnessProfile';

export const XPBar = ({ xp }: { xp: number }) => {
  const { nivel, xpAtual, xpProximo, progresso } = calcLevel(xp);
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2 text-xs">
        <span className="font-semibold">Nível {nivel}</span>
        <span className="tabular-nums text-muted-foreground">{xpAtual}/{xpProximo} XP</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="fit-bar h-full rounded-full bg-primary" style={{ width: `${progresso}%` }} />
      </div>
    </div>
  );
};
