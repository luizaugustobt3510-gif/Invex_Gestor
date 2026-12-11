/**
 * Catálogo central de módulos do Invex.
 *
 * Fonte única da verdade para:
 *  - Ativação/desativação por empresa (GestaoModulos, ModulosEmpresa)
 *  - Templates por tipo de empresa (companyTypeTemplates)
 *  - Referências futuras em Dashboard/Sidebar
 *
 * Regra: adicionar módulos aqui NÃO ativa nada automaticamente.
 * A ativação real ocorre em `company_modules` (por empresa)
 * e `user_module_permissions` (por usuário).
 *
 * Desativar um módulo APENAS oculta menus e bloqueia acesso.
 * Nenhum dado é apagado — reativar restaura tudo.
 */

export interface SubmoduleDef {
  key: string; // composite: "<module>.<sub>"
  label: string;
}

export interface ModuleDef {
  /** DB module_key gravado em company_modules */
  key: string;
  label: string;
  description: string;
  /** Rota principal do módulo (para atalhos/dashboard) */
  route?: string;
  submodules: SubmoduleDef[];
  /** Módulo pai (ex.: submódulos da Clínica). Só fica disponível com o pai ativo. */
  parent?: string;
  /** Se true, é um módulo "core" que não deve aparecer no toggle
   *  (ex.: Dashboard/Perfil, sempre disponíveis) */
  core?: boolean;
}

export const MODULES_CATALOG: ModuleDef[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Painel inicial consolidado da empresa. Se desativado para um usuário, ele verá atalhos rápidos aos módulos elegíveis.',
    route: '/',
    submodules: [],
  },
  {
    key: 'logistica',
    label: 'Logística / Estoque',
    description: 'Estoque, conferência, ordens de compra, importações, scanner QR.',
    route: '/logistica/dashboard',
    submodules: [
      { key: 'logistica.dashboard', label: 'Dashboard' },
      { key: 'logistica.indicadores', label: 'Indicadores' },
      { key: 'logistica.estoque', label: 'Estoque' },
      { key: 'logistica.ordem_compra', label: 'Ordens de Compra' },
      { key: 'logistica.conciliacao_estoque', label: 'Conciliação de Estoque' },
      { key: 'logistica.solicitacoes', label: 'Solicitações' },
      { key: 'logistica.fornecedores', label: 'Fornecedores' },
      { key: 'logistica.curva_abc', label: 'Curva ABC' },
      { key: 'logistica.estoque_setores', label: 'Estoque por Setor' },

    ],
  },
  {
    key: 'rh',
    label: 'Gestão de Pessoas',
    description: 'Gestão de pessoas, férias, ASO, treinamentos, ocorrências.',
    route: '/rh',
    submodules: [
      { key: 'rh.dashboard', label: 'Dashboard' },
      { key: 'rh.desligamentos', label: 'Desligamentos' },
      { key: 'rh.turnover', label: 'Turnover' },
      { key: 'rh.ferias', label: 'Férias' },
      { key: 'rh.atestados', label: 'Atestados' },
      { key: 'rh.aso', label: 'ASO' },
      { key: 'rh.treinamentos', label: 'Treinamentos' },
      { key: 'rh.avaliacoes', label: 'Avaliações' },
      { key: 'rh.ocorrencias', label: 'Ocorrências' },
      { key: 'rh.beneficios', label: 'Benefícios' },
      { key: 'rh.analises_indicadores', label: 'Análises e Indicadores' },
    ],
  },
  {
    key: 'financeiro',
    label: 'Financeiro',
    description: 'Controle financeiro, fluxo de caixa e relatórios.',
    route: '/financeiro',
    submodules: [
      { key: 'financeiro.dashboard', label: 'Dashboard' },
      { key: 'financeiro.lancamentos', label: 'Lançamentos' },
      { key: 'financeiro.fluxo_caixa', label: 'Fluxo de Caixa' },
      { key: 'financeiro.relatorios', label: 'Relatórios' },
      { key: 'financeiro.dre', label: 'DRE' },
      { key: 'financeiro.vencimentos', label: 'Vencimentos' },
      { key: 'financeiro.contas_pagar', label: 'Contas a Pagar' },
      { key: 'financeiro.contas_receber', label: 'Contas a Receber' },
      { key: 'financeiro.conciliacao', label: 'Conciliação Bancária' },
      { key: 'financeiro.orcamentos', label: 'Orçamentos' },
      { key: 'financeiro.centros_custo', label: 'Centros de Custo' },
    ],
  },
  {
    key: 'producao',
    label: 'Produção',
    description: 'Transformação de matéria-prima em produto final com rastreio de lote, fichas técnicas, indicadores e gráficos. A entrada de matéria-prima fica em Logística > Estoque e o custo vai para o Financeiro.',
    route: '/producao',
    submodules: [
      { key: 'producao.dashboard', label: 'Visão geral' },
      { key: 'producao.processar', label: 'Processar' },
      { key: 'producao.lotes', label: 'Lotes e rastreio' },
      { key: 'producao.fichas', label: 'Fichas técnicas' },
    ],
  },
  {
    key: 'vendas',
    label: 'Comercial / Vendas',
    description: 'PDV, histórico de vendas, relatórios de vendas.',
    route: '/vendas',
    submodules: [],
  },
  {
    key: 'manutencao',
    label: 'Manutenção',
    description: 'Chamados, PMOC, máquinas com QR, cadastro e ordens de serviço de manutenção.',
    route: '/manutencao',
    submodules: [
      { key: 'manutencao.dashboard', label: 'Dashboard' },
      { key: 'manutencao.chamados', label: 'Chamados' },
      { key: 'manutencao.pmoc', label: 'PMOC' },
      { key: 'manutencao.maquinas', label: 'Máquinas e empresas atendidas' },
      { key: 'manutencao.cadastro', label: 'Cadastro' },
      { key: 'manutencao.listagem', label: 'Listagem' },
      { key: 'manutencao.os', label: 'Ordens de Serviço' },
    ],
  },
  {
    key: 'setores',
    label: 'Setores',
    description: 'Cadastro e listagem de setores da empresa. Utilizado em toda a plataforma (assinaturas, dispensação, solicitações etc.).',
    route: '/listar-setores',
    submodules: [],
  },
  {
    key: 'solicitacao_materiais',
    label: 'Solicitar Materiais',
    description: 'Permite que qualquer setor (enfermagem, recepção, clínica, etc.) solicite materiais ao almoxarifado, buscando pelo catálogo cadastrado da empresa.',
    route: '/solicitar-material',
    submodules: [],
  },


  // Slots para expansão futura — não têm telas ainda,
  // mas já podem ser ativados/desativados por empresa.
  {
    key: 'agenda',
    parent: 'clinica',
    label: 'Agenda',
    description: 'Agendamentos de atendimentos para pacientes e profissionais.',
    route: '/clinica/agenda',
    submodules: [],
  },
  {
    key: 'prontuario',
    parent: 'clinica',
    label: 'Prontuário',
    description: 'Histórico clínico dos pacientes: evoluções, anexos e atendimentos.',
    route: '/clinica/pacientes',
    submodules: [
      { key: 'prontuario.pacientes', label: 'Pacientes' },
      { key: 'prontuario.registros', label: 'Registros de Prontuário' },
    ],
  },
  {
    key: 'anamnese',
    parent: 'clinica',
    label: 'Anamnese Digital',
    description: 'Anamneses digitais, modelos personalizáveis e PDFs vinculados ao prontuário. Exclusivo para clínicas — ativado pelo Super Admin.',
    route: '/clinica/anamnese/nova',
    submodules: [],
  },
  {
    key: 'evolucao',
    parent: 'clinica',
    label: 'Evolução Clínica',
    description: 'Registro manual de evoluções clínicas com mensagens rápidas configuráveis e assinatura eletrônica/manuscrita do paciente e do profissional.',
    route: '/clinica/evolucao',
    submodules: [
      { key: 'evolucao.registros', label: 'Registros' },
      { key: 'evolucao.mensagens', label: 'Mensagens Rápidas' },
    ],
  },
  {
    key: 'receituario',
    parent: 'clinica',
    label: 'Receituário',
    description: 'Emissão e histórico de receitas médicas (simples, especial e controlada) vinculadas ao paciente.',
    route: '/clinica/receituario',
    submodules: [],
  },
  {
    key: 'assinaturas',
    label: 'Assinaturas Eletrônicas',
    description: 'Biblioteca pessoal de assinaturas eletrônicas — desenhe ou envie imagens com nome/CRM abaixo. Reutilize em evoluções e anamneses.',
    route: '/assinaturas',
    submodules: [],
  },
  {
    key: 'dispensacao',
    parent: 'clinica',
    label: 'Dispensação de Materiais',
    description: 'Registro de uso de insumos. Interna: logística disponibiliza para setor. Paciente: enfermagem/clínica registra uso por atendimento.',
    route: '/dispensacao',
    submodules: [
      { key: 'dispensacao.interna', label: 'Interna (Setor)' },
      { key: 'dispensacao.paciente', label: 'Paciente' },
    ],
  },
  {
    key: 'faturamento',
    parent: 'clinica',
    label: 'Faturamento',
    description: 'Consulta e cobrança de dispensações. Filtros por data, paciente, exame e status.',
    route: '/faturamento',
    submodules: [],
  },
  {
    key: 'clinica',
    label: 'Clínica',
    description: 'Agenda, prontuário, anamnese, evolução, receituário, dispensação e faturamento. Ative a Clínica e escolha os submódulos.',
    submodules: [],
  },
  {
    key: 'ordem_servico',
    label: 'Ordem de Serviço',
    description: 'Abertura, execução e faturamento de OS (em desenvolvimento).',
    submodules: [],
  },
  {
    key: 'relatorios',
    label: 'Relatórios',
    description: 'Relatórios consolidados entre módulos (em desenvolvimento).',
    submodules: [],
  },
];

export const getModuleByKey = (key: string): ModuleDef | undefined =>
  MODULES_CATALOG.find((m) => m.key === key);

/** Chaves dos submódulos de cada módulo pai (ex.: clinica → agenda, prontuario...). */
export const CHILD_MODULES: Record<string, string[]> = MODULES_CATALOG.reduce((acc, m) => {
  if (m.parent) (acc[m.parent] ||= []).push(m.key);
  return acc;
}, {} as Record<string, string[]>);

export const MODULE_PARENT: Record<string, string> = Object.fromEntries(
  MODULES_CATALOG.filter((m) => m.parent).map((m) => [m.key, m.parent as string]),
);

/** Módulos que começam desligados até o Super Admin ligar na empresa. */
export const OPT_IN_MODULES = new Set(['anamnese']);

/**
 * Se o módulo está ligado na empresa. Submódulos da Clínica ficam desligados
 * sempre que a Clínica estiver desligada; chaves compostas ("logistica.estoque")
 * exigem o módulo base ligado.
 */
export const isModuleOnForCompany = (companyModules: Record<string, boolean>, key: string): boolean => {
  if (key.includes('.')) {
    const [base] = key.split('.');
    return isModuleOnForCompany(companyModules, base) && companyModules[key] !== false;
  }
  const parent = MODULE_PARENT[key];
  if (parent && companyModules[parent] === false) return false;
  return companyModules[key] ?? !OPT_IN_MODULES.has(key);
};
