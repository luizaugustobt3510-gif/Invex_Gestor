import { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Mantido por compatibilidade: todos os cartões usam a mesma superfície fosca. */
  glow?: 'cyan' | 'fuchsia' | 'none';
}

export const FitnessCard = ({ children, glow: _glow, className, ...rest }: Props) => (
  <div {...rest} className={cn('rounded-2xl border border-border bg-card p-4', className)}>
    {children}
  </div>
);
