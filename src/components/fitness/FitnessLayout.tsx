import { ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { Sun, Dumbbell, TrendingUp, Apple, User, Play, ChevronRight } from 'lucide-react';
import { readSession } from '@/hooks/useFitnessActiveSession';
import { useFitnessTheme } from '@/hooks/useFitnessTheme';
import { cn } from '@/lib/utils';

interface Props {
  children: ReactNode;
  hideNav?: boolean;
  /** A tela já mostra o treino em andamento por conta própria */
  hideActiveWorkout?: boolean;
}

const NAV = [
  { to: '/fitness', icon: Sun, label: 'Hoje', match: ['/fitness'] },
  { to: '/fitness/treinos', icon: Dumbbell, label: 'Treinos', match: ['/fitness/treinos', '/fitness/gerar-treino'] },
  { to: '/fitness/alimentacao', icon: Apple, label: 'Nutrição', match: ['/fitness/alimentacao', '/fitness/emagrecimento'] },
  { to: '/fitness/evolucao', icon: TrendingUp, label: 'Evolução', match: ['/fitness/evolucao', '/fitness/historico', '/fitness/conquistas'] },
];

/** Telas irmãs dentro de uma mesma aba do menu */
const SUBTABS: Record<string, { to: string; label: string }[]> = {
  '/fitness/alimentacao': [
    { to: '/fitness/alimentacao', label: 'Alimentação' },
    { to: '/fitness/emagrecimento', label: 'Emagrecer' },
  ],
  '/fitness/evolucao': [
    { to: '/fitness/evolucao', label: 'Gráficos' },
    { to: '/fitness/historico', label: 'Histórico' },
    { to: '/fitness/conquistas', label: 'Conquistas' },
  ],
};

export const FitnessLayout = ({ children, hideNav, hideActiveWorkout }: Props) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, isLight, isNeon } = useFitnessTheme();
  // Treino minimizado: atalho para voltar a ele
  const running = hideNav || hideActiveWorkout ? null : readSession();
  const activeWorkout = running && running.startedAt > 0 ? running : null;
  const path = pathname.replace(/\/+$/, '') || '/fitness';
  const current = NAV.find(n => n.match.includes(path));
  const subtabs = current ? SUBTABS[current.to] : undefined;

  return (
    <div
      className={cn('fitness-theme min-h-[100dvh] bg-background text-foreground overflow-x-hidden', isLight && 'fitness-light', isNeon && 'fitness-neon')}
      data-fitness-theme={theme}
    >
      <div className={cn('max-w-xl mx-auto px-4', hideNav ? 'pb-8' : 'pb-28')} style={{ paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
        {!hideNav && (
          <header className="flex items-center justify-between h-11 mb-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Invex <span className="text-primary">Fitness</span></span>
            <Link to="/fitness/perfil" aria-label="Meu perfil" title="Meu perfil"
              className={cn('fit-press h-11 w-11 rounded-full border flex items-center justify-center', path === '/fitness/perfil' ? 'border-primary text-primary bg-primary/10' : 'border-border bg-card text-muted-foreground')}>
              <User className="w-5 h-5" />
            </Link>
          </header>
        )}
        {!hideNav && subtabs && (
          <nav aria-label={current?.label} className="mb-5 flex gap-1 p-1 rounded-full bg-card border border-border">
            {subtabs.map(t => (
              <NavLink key={t.to} to={t.to}
                className={({ isActive }) => cn('fit-press flex-1 min-h-11 rounded-full flex items-center justify-center text-sm font-semibold', isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
                {t.label}
              </NavLink>
            ))}
          </nav>
        )}
        {activeWorkout && (
          <button onClick={() => navigate('/fitness/treinos')}
            className="fit-press w-full mb-4 min-h-14 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 flex items-center gap-3 text-left">
            <span className="h-9 w-9 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center"><Play className="w-4 h-4" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs text-primary font-semibold">Treino em andamento</span>
              <span className="block truncate font-semibold">{activeWorkout.workoutNome}</span>
            </span>
            <ChevronRight className="w-5 h-5 shrink-0 text-primary" />
          </button>
        )}
        {children}
      </div>

      {!hideNav && (
        <nav aria-label="Menu principal" className="fit-nav fixed bottom-0 inset-x-0 z-50 border-t border-border">
          <div className="max-w-xl mx-auto grid grid-cols-4 px-2">
            {NAV.map(({ to, icon: Icon, label, match }) => {
              const active = match.includes(path);
              return (
                <Link key={to} to={to} aria-current={active ? 'page' : undefined}
                  className={cn('fit-press flex flex-col items-center justify-center gap-1 min-h-16 text-[11px] font-semibold', active ? 'text-primary' : 'text-muted-foreground')}>
                  <span className={cn('h-8 w-14 rounded-full flex items-center justify-center transition-colors', active && 'bg-primary/15')}>
                    <Icon className="w-5 h-5" />
                  </span>
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
