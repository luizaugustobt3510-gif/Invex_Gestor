export interface Insight {
  module: 'logistica' | 'financeiro' | 'vendas' | 'rh' | 'manutencao';
  type: 'success' | 'warning' | 'danger';
  title: string;
  message: string;
  suggestion?: string;
  action?: string; // navigation path when clicked
}

export const MODULE_LABELS: Record<string, string> = {
  logistica: 'Logística',
  financeiro: 'Financeiro',
  vendas: 'Vendas',
  rh: 'Gestão de Pessoas',
  manutencao: 'Manutenção',
};
