import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Institucional from "./pages/Institucional";
import PublicPolicies from "./pages/PublicPolicies";
import PublicPricing from "./pages/PublicPricing";
import ValidarReceita from "./pages/ValidarReceita";
import { AuthProvider } from "./contexts/AuthContext";
import { RoleProtectedRoute } from "./components/RoleProtectedRoute";
import { EmailRestrictedRoute } from "./components/EmailRestrictedRoute";
import Index from "./pages/Index";
import Login from "./pages/Login";
import AcceptInvite from "./pages/AcceptInvite";
import CadastrarMaterial from "./pages/CadastrarMaterial";
import GerarOC from "./pages/GerarOC";
import AtualizarEstoque from "./pages/AtualizarEstoque";
import DashboardLogistica from "./pages/DashboardLogistica";

import CriarSetor from "./pages/CriarSetor";
import ListarSetores from "./pages/ListarSetores";
import SolicitarMaterial from "./pages/SolicitarMaterial";
import ListarSolicitacoes from "./pages/ListarSolicitacoes";
import CriarUsuario from "./pages/CriarUsuario";
import GerenciarOC from "./pages/GerenciarOC";
import ListarEmpresas from "./pages/ListarEmpresas";
import ImportarPlanilha from "./pages/ImportarPlanilha";
import QRScanner from "./pages/QRScanner";
import GerarQRCode from "./pages/GerarQRCode";
import HistoricoMovimentacoes from "./pages/HistoricoMovimentacoes";
import Conciliacao from "./pages/Conciliacao";
import Recontagem from "./pages/Recontagem";
import InstalarApp from "./pages/InstalarApp";
import GestaoEmpresas from "./pages/GestaoEmpresas";
import GestaoModulos from "./pages/GestaoModulos";
import ModulosEmpresa from "./pages/ModulosEmpresa";
import GestaoPerfis from "./pages/GestaoPerfis";
import GestaoPlanos from "./pages/GestaoPlanos";
import ConfigSistema from "./pages/ConfigSistema";
import LogsAuditoria from "./pages/LogsAuditoria";
import NotFound from "./pages/NotFound";
import MeuPerfil from "./pages/MeuPerfil";
import ResetPassword from "./pages/ResetPassword";
import DemoMode from "./pages/DemoMode";
import ItensCriticos from "./pages/ItensCriticos";
import DashboardRH from "./pages/rh/DashboardRH";
import Colaboradores from "./pages/rh/Colaboradores";
import Ferias from "./pages/rh/Ferias";
import Atestados from "./pages/rh/Atestados";
import Treinamentos from "./pages/rh/Treinamentos";
import BancoDeHoras from "./pages/rh/BancoDeHoras";
import Avaliacoes from "./pages/rh/Avaliacoes";
import AnalisesIndicadores from "./pages/rh/AnalisesIndicadores";
import ASOControl from "./pages/rh/ASOControl";
import Ocorrencias from "./pages/rh/Ocorrencias";
import Desenvolvimento from "./pages/rh/Desenvolvimento";
import PainelDiario from "./pages/rh/PainelDiario";
import Desligamentos from "./pages/rh/Desligamentos";
import ImportarFuncionarios from "./pages/rh/ImportarFuncionarios";
import Turnover from "./pages/rh/Turnover";
import GestaoUsuarios from "./pages/GestaoUsuarios";
import GestaoUsuariosModulos from "./pages/GestaoUsuariosModulos";
import FitnessLogin from "./pages/fitness/FitnessLogin";
import FitnessOnboarding from "./pages/fitness/FitnessOnboarding";
import FitnessDashboard from "./pages/fitness/FitnessDashboard";
import FitnessPerfil from "./pages/fitness/FitnessPerfil";
import FitnessTreinos from "./pages/fitness/FitnessTreinos";
import FitnessEvolucao from "./pages/fitness/FitnessEvolucao";
import FitnessHistorico from "./pages/fitness/FitnessHistorico";
import FitnessConquistas from "./pages/fitness/FitnessConquistas";
import FitnessAlimentacao from "./pages/fitness/FitnessAlimentacao";
import FitnessGerarTreino from "./pages/fitness/FitnessGerarTreino";
import FitnessEmagrecimento from "./pages/fitness/FitnessEmagrecimento";
import { FitnessProtectedRoute } from "./components/FitnessProtectedRoute";
import { FitnessPremiumRoute } from "./components/fitness/FitnessPremium";
import Pacientes from "./pages/clinica/Pacientes";
import PacienteProntuario from "./pages/clinica/PacienteProntuario";
import Agenda from "./pages/clinica/Agenda";
import AnamneseModelos from "./pages/clinica/AnamneseModelos";
import RegioesAnatomicas from "./pages/clinica/RegioesAnatomicas";
import AnamneseRespostasRapidas from "./pages/clinica/AnamneseRespostasRapidas";
import NovaAnamnese from "./pages/clinica/NovaAnamnese";
import DashboardEnfermagem from "./pages/clinica/DashboardEnfermagem";
import Evolucao from "./pages/clinica/Evolucao";
import EvolucaoMensagens from "./pages/clinica/EvolucaoMensagens";
import Receituario from "./pages/clinica/Receituario";
import PrescricaoRapidas from "./pages/clinica/PrescricaoRapidas";
import DashboardFinanceiro from "./pages/financeiro/DashboardFinanceiro";
import Lancamentos from "./pages/financeiro/Lancamentos";
import ImportarFinanceiro from "./pages/financeiro/ImportarFinanceiro";
import FluxoCaixa from "./pages/financeiro/FluxoCaixa";
import RelatoriosFinanceiros from "./pages/financeiro/RelatoriosFinanceiros";
import DRE from "./pages/financeiro/DRE";
import Vencimentos from "./pages/financeiro/Vencimentos";
import CentrosCusto from "./pages/financeiro/CentrosCusto";
import Orcamentos from "./pages/financeiro/Orcamentos";
import ConciliacaoBancaria from "./pages/financeiro/ConciliacaoBancaria";
import { ContasPagar, ContasReceber } from "./pages/financeiro/ContasPagarReceber";
import DashboardVendas from "./pages/vendas/DashboardVendas";
import PDV from "./pages/vendas/PDV";
import HistoricoVendas from "./pages/vendas/HistoricoVendas";
import RelatoriosVendas from "./pages/vendas/RelatoriosVendas";
import Compradores from "./pages/vendas/Compradores";
import ProdutosVendas from "./pages/vendas/ProdutosVendas";
import Fornecedores from "./pages/logistica/Fornecedores";
import ProducaoDashboard from "./pages/producao/ProducaoDashboard";
import ProducaoProcessar from "./pages/producao/Processar";
import ProducaoLotes from "./pages/producao/Lotes";
import ProducaoFichas from "./pages/producao/FichasTecnicas";
import EntradaMateriaPrima from "./pages/logistica/EntradaMateriaPrima";
import Reposicao from "./pages/logistica/Reposicao";
import CurvaABCInteligente from "./pages/logistica/CurvaABCInteligente";
import EstoqueInteligente from "./pages/logistica/EstoqueInteligente";
import EstoqueSetores from "./pages/logistica/EstoqueSetores";
import ControleValidades from "./pages/logistica/ControleValidades";
import IndicadoresLogistica from "./pages/logistica/IndicadoresLogistica";

import DashboardManutencao from "./pages/manutencao/DashboardManutencao";
import CadastroManutencao from "./pages/manutencao/CadastroManutencao";
import ListagemManutencao from "./pages/manutencao/ListagemManutencao";
import SolicitacaoOS from "./pages/manutencao/SolicitacaoOS";
import ChamadosManutencao from "./pages/manutencao/Chamados";
import EmpresasAtendidas from "./pages/manutencao/EmpresasAtendidas";
import MaquinasManutencao from "./pages/manutencao/Maquinas";
import PmocManutencao from "./pages/manutencao/Pmoc";
import PmocPreencher from "./pages/manutencao/PmocPreencher";
import PortalChamados from "./pages/manutencao/PortalChamados";
import DashboardBeneficios from "./pages/beneficios/DashboardBeneficios";
import CadastroBeneficios from "./pages/beneficios/CadastroBeneficios";
import VinculoBeneficios from "./pages/beneficios/VinculoBeneficios";
import ControleMensalBeneficios from "./pages/beneficios/ControleMensalBeneficios";
import DashboardFolha from "./pages/folha/DashboardFolha";
import ConfiguracaoFolha from "./pages/folha/ConfiguracaoFolha";
import SimulacaoFolha from "./pages/folha/SimulacaoFolha";
import HistoricoFolha from "./pages/folha/HistoricoFolha";
import Changelog from "./pages/Changelog";
import GestaoChangelog from "./pages/GestaoChangelog";
import GestaoSuporte from "./pages/GestaoSuporte";
import ContasApps from "./pages/ContasApps";
import GestaoDownloads from "./pages/GestaoDownloads";
import RotinaLogin from "./pages/rotina/RotinaLogin";
import RotinaApp from "./pages/rotina/RotinaApp";
import FinancasLogin from "./pages/financas/FinancasLogin";
import FinancasApp from "./pages/financas/FinancasApp";
import {
  FINANCAS_APP_PATH,
  FINANCAS_LOGIN_PATH,
  FINANCAS_LEGACY_APP_PATH,
  FINANCAS_LEGACY_LOGIN_PATH,
} from "./lib/financas/routes";
import { ChangelogModal } from "./components/ChangelogModal";
import Assinaturas from "./pages/Assinaturas";
import Dispensacao from "./pages/Dispensacao";
import Faturamento from "./pages/Faturamento";
const queryClient = new QueryClient();

function LegacyFinancasRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route path="/demo" element={<DemoMode />} />
            <Route path="/institucional" element={<Institucional />} />
            <Route path="/termos" element={<PublicPolicies kind="terms" />} />
            <Route path="/privacidade" element={<PublicPolicies kind="privacy" />} />
            <Route path="/reembolso" element={<PublicPolicies kind="refund" />} />
            <Route path="/precos" element={<PublicPricing />} />
            <Route path="/chamados/:token" element={<PortalChamados />} />
            <Route path="/m/:qr" element={<PortalChamados />} />
            <Route path="/validar" element={<ValidarReceita />} />
            <Route path="/validar/:codigo" element={<ValidarReceita />} />
            
            {/* Home — all authenticated roles */}
            <Route path="/" element={
              <RoleProtectedRoute allowedRoles={['superadm', 'admin', 'solicitante', 'logistica', 'rh', 'financeiro', 'visualizador', 'usuario almox', 'manutencao', 'fitness', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']}>
                <Index />
              </RoleProtectedRoute>
            } />
            
            {/* === LOGÍSTICA === */}
            <Route path="/logistica/dashboard" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.dashboard"><DashboardLogistica /></RoleProtectedRoute>} />
            <Route path="/logistica/indicadores" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.indicadores"><IndicadoresLogistica /></RoleProtectedRoute>} />
            <Route path="/cadastrar-material" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.estoque"><CadastrarMaterial /></RoleProtectedRoute>} />
            <Route path="/atualizar-estoque" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.estoque"><AtualizarEstoque /></RoleProtectedRoute>} />
            <Route path="/gerar-oc" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.ordem_compra"><GerarOC /></RoleProtectedRoute>} />
            <Route path="/gerenciar-oc" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.ordem_compra"><GerenciarOC /></RoleProtectedRoute>} />
            <Route path="/criar-setor" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="setores"><CriarSetor /></RoleProtectedRoute>} />
            <Route path="/listar-setores" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="setores"><ListarSetores /></RoleProtectedRoute>} />
            <Route path="/conciliacao" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.conciliacao_estoque"><Conciliacao /></RoleProtectedRoute>} />
            <Route path="/qr-scanner" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><QRScanner /></RoleProtectedRoute>} />
            <Route path="/gerar-qrcode" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><GerarQRCode /></RoleProtectedRoute>} />
            <Route path="/historico-movimentacoes" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><HistoricoMovimentacoes /></RoleProtectedRoute>} />
            <Route path="/importar-planilha" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><ImportarPlanilha /></RoleProtectedRoute>} />
            <Route path="/recontagem" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><Recontagem /></RoleProtectedRoute>} />
            <Route path="/itens-criticos" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><ItensCriticos /></RoleProtectedRoute>} />
            <Route path="/controle-validades" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><ControleValidades /></RoleProtectedRoute>} />
            <Route path="/reposicao" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox']} moduleKey="logistica" submoduleKey="logistica.estoque"><Reposicao /></RoleProtectedRoute>} />
            <Route path="/conferencia-temperatura" element={<Navigate to="/" replace />} />

            <Route path="/fornecedores" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica"><Fornecedores /></RoleProtectedRoute>} />
            <Route path="/curva-abc" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica"><CurvaABCInteligente /></RoleProtectedRoute>} />
            <Route path="/estoque-inteligente" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica"><EstoqueInteligente /></RoleProtectedRoute>} />
            <Route path="/estoque-setores" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox', 'enfermagem', 'enfermeiro', 'clinica']} moduleKey="logistica" submoduleKey="logistica.estoque_setores"><EstoqueSetores /></RoleProtectedRoute>} />



            {/* === SOLICITAÇÕES === */}
            <Route path="/solicitar-material" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox', 'solicitante', 'enfermagem', 'enfermeiro', 'recepcionista', 'clinica']} moduleKey="solicitacao_materiais"><SolicitarMaterial /></RoleProtectedRoute>} />
            <Route path="/listar-solicitacoes" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'usuario almox', 'solicitante']} moduleKey="logistica" submoduleKey="logistica.solicitacoes"><ListarSolicitacoes /></RoleProtectedRoute>} />
            
            {/* === ADMIN === */}
            <Route path="/criar-usuario" element={<RoleProtectedRoute allowedRoles={['superadm', 'admin']}><CriarUsuario /></RoleProtectedRoute>} />
            <Route path="/instalar-app" element={<RoleProtectedRoute allowedRoles={['admin']}><InstalarApp /></RoleProtectedRoute>} />

            {/* === SUPERADMIN === */}
            <Route path="/listar-empresas" element={<RoleProtectedRoute allowedRoles={['superadm']}><ListarEmpresas /></RoleProtectedRoute>} />
            <Route path="/gestao-empresas" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoEmpresas /></RoleProtectedRoute>} />
            <Route path="/gestao-usuarios" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoUsuarios /></RoleProtectedRoute>} />
            <Route path="/gestao-usuarios-modulos" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoUsuariosModulos /></RoleProtectedRoute>} />
            <Route path="/gestao-modulos" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoModulos /></RoleProtectedRoute>} />
            <Route path="/gestao-planos" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoPlanos /></RoleProtectedRoute>} />
            <Route path="/config-sistema" element={<RoleProtectedRoute allowedRoles={['superadm']}><ConfigSistema /></RoleProtectedRoute>} />
            <Route path="/logs-auditoria" element={<RoleProtectedRoute allowedRoles={['superadm']}><LogsAuditoria /></RoleProtectedRoute>} />

            {/* === PERFIL === */}
            <Route path="/meu-perfil" element={<RoleProtectedRoute allowedRoles={['superadm', 'admin', 'usuario almox', 'solicitante', 'logistica', 'rh', 'financeiro', 'visualizador', 'manutencao', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']}><MeuPerfil /></RoleProtectedRoute>} />
            <Route path="/assinaturas" element={<RoleProtectedRoute allowedRoles={['superadm', 'admin', 'usuario almox', 'solicitante', 'logistica', 'rh', 'financeiro', 'visualizador', 'manutencao', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="assinaturas"><Assinaturas /></RoleProtectedRoute>} />
            <Route path="/dispensacao" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista', 'logistica', 'usuario almox']} moduleKey="dispensacao"><Dispensacao /></RoleProtectedRoute>} />
            <Route path="/faturamento" element={<RoleProtectedRoute allowedRoles={['superadm', 'admin', 'financeiro', 'clinica']} moduleKey="faturamento"><Faturamento /></RoleProtectedRoute>} />



            {/* === MÓDULOS DA EMPRESA (admin da empresa) === */}
            <Route path="/configuracoes/modulos-empresa" element={<RoleProtectedRoute allowedRoles={['superadm']}><ModulosEmpresa /></RoleProtectedRoute>} />
            <Route path="/configuracoes/perfis" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoPerfis /></RoleProtectedRoute>} />

            {/* === GESTÃO DE PESSOAS === */}
            <Route path="/rh" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.dashboard"><DashboardRH /></RoleProtectedRoute>} />
            <Route path="/rh/colaboradores" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.dashboard"><Colaboradores /></RoleProtectedRoute>} />
            <Route path="/rh/ferias" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.ferias"><Ferias /></RoleProtectedRoute>} />
            <Route path="/rh/atestados" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.atestados"><Atestados /></RoleProtectedRoute>} />
            <Route path="/rh/treinamentos" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.treinamentos"><Treinamentos /></RoleProtectedRoute>} />
            <Route path="/rh/banco-de-horas" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.dashboard"><BancoDeHoras /></RoleProtectedRoute>} />
            <Route path="/rh/avaliacoes" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.avaliacoes"><Avaliacoes /></RoleProtectedRoute>} />
            <Route path="/rh/analises" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.analises_indicadores"><AnalisesIndicadores /></RoleProtectedRoute>} />
            <Route path="/rh/indicadores" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.analises_indicadores"><AnalisesIndicadores /></RoleProtectedRoute>} />
            <Route path="/rh/graficos" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.analises_indicadores"><AnalisesIndicadores /></RoleProtectedRoute>} />
            <Route path="/rh/aso" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.aso"><ASOControl /></RoleProtectedRoute>} />
            <Route path="/rh/ocorrencias" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.ocorrencias"><Ocorrencias /></RoleProtectedRoute>} />
            <Route path="/rh/desenvolvimento" element={<Navigate to="/rh/dashboard" replace />} />
            <Route path="/rh/painel-diario" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.dashboard"><PainelDiario /></RoleProtectedRoute>} />
            <Route path="/rh/desligamentos" element={<RoleProtectedRoute allowedRoles={['admin', 'rh']} moduleKey="rh" submoduleKey="rh.desligamentos"><Desligamentos /></RoleProtectedRoute>} />
            <Route path="/rh/turnover" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'visualizador']} moduleKey="rh" submoduleKey="rh.turnover"><Turnover /></RoleProtectedRoute>} />
            <Route path="/rh/importar-funcionarios" element={<RoleProtectedRoute allowedRoles={['admin', 'rh']} moduleKey="rh" submoduleKey="rh.dashboard"><ImportarFuncionarios /></RoleProtectedRoute>} />

            {/* === INVEX FITNESS — exclusivo empresa Invex Fitness === */}
            <Route path="/fitness/login" element={<FitnessLogin />} />
            <Route path="/academia" element={<Navigate to="/fitness" replace />} />
            <Route path="/academia/*" element={<Navigate to="/fitness" replace />} />
            <Route path="/fitness" element={<FitnessProtectedRoute><FitnessDashboard /></FitnessProtectedRoute>} />
            <Route path="/fitness/onboarding" element={<FitnessProtectedRoute><FitnessOnboarding /></FitnessProtectedRoute>} />
            <Route path="/fitness/perfil" element={<FitnessProtectedRoute><FitnessPerfil /></FitnessProtectedRoute>} />
            <Route path="/fitness/treinos" element={<FitnessProtectedRoute><FitnessTreinos /></FitnessProtectedRoute>} />
            <Route path="/fitness/evolucao" element={<FitnessProtectedRoute><FitnessPremiumRoute feature="Gráficos de evolução"><FitnessEvolucao /></FitnessPremiumRoute></FitnessProtectedRoute>} />
            <Route path="/fitness/historico" element={<FitnessProtectedRoute><FitnessHistorico /></FitnessProtectedRoute>} />
            <Route path="/fitness/conquistas" element={<FitnessProtectedRoute><FitnessConquistas /></FitnessProtectedRoute>} />
            <Route path="/fitness/alimentacao" element={<FitnessProtectedRoute><FitnessPremiumRoute feature="Plano de alimentação"><FitnessAlimentacao /></FitnessPremiumRoute></FitnessProtectedRoute>} />
            <Route path="/fitness/gerar-treino" element={<FitnessProtectedRoute><FitnessPremiumRoute feature="Gerar treino inteligente"><FitnessGerarTreino /></FitnessPremiumRoute></FitnessProtectedRoute>} />
            <Route path="/fitness/emagrecimento" element={<FitnessProtectedRoute><FitnessEmagrecimento /></FitnessProtectedRoute>} />

            {/* === CLÍNICA (Prontuário + Agenda) === */}
            <Route path="/clinica/pacientes" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'rh', 'visualizador', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="prontuario"><Pacientes /></RoleProtectedRoute>} />
            <Route path="/clinica/pacientes/:id" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'rh', 'visualizador', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="prontuario"><PacienteProntuario /></RoleProtectedRoute>} />
            <Route path="/clinica/agenda" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'rh', 'visualizador', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="agenda"><Agenda /></RoleProtectedRoute>} />
            <Route path="/clinica/anamnese/modelos" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro']} moduleKey="anamnese"><AnamneseModelos /></RoleProtectedRoute>} />
            <Route path="/clinica/anamnese/rapidas" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro']} moduleKey="anamnese"><AnamneseRespostasRapidas /></RoleProtectedRoute>} />
            <Route path="/clinica/anamnese/nova" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro']} moduleKey="anamnese"><NovaAnamnese /></RoleProtectedRoute>} />
            <Route path="/clinica/anamnese/nova/:patientId" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro']} moduleKey="anamnese"><NovaAnamnese /></RoleProtectedRoute>} />
            <Route path="/clinica/enfermagem/dashboard" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro']}><DashboardEnfermagem /></RoleProtectedRoute>} />
            <Route path="/clinica/anamnese/regioes" element={<RoleProtectedRoute allowedRoles={['admin']} moduleKey="anamnese"><RegioesAnatomicas /></RoleProtectedRoute>} />
            <Route path="/clinica/evolucao" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="evolucao"><Evolucao /></RoleProtectedRoute>} />
            <Route path="/clinica/evolucao/:patientId" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="evolucao"><Evolucao /></RoleProtectedRoute>} />
            <Route path="/clinica/evolucao/mensagens" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica']} moduleKey="evolucao"><EvolucaoMensagens /></RoleProtectedRoute>} />
            <Route path="/clinica/receituario" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="receituario"><Receituario /></RoleProtectedRoute>} />
            <Route path="/clinica/receituario/rapidas" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="receituario"><PrescricaoRapidas /></RoleProtectedRoute>} />
            <Route path="/clinica/receituario/:patientId" element={<RoleProtectedRoute allowedRoles={['admin', 'clinica', 'enfermagem', 'enfermeiro', 'recepcionista']} moduleKey="receituario"><Receituario /></RoleProtectedRoute>} />





            
            
            {/* === FINANCEIRO === */}
            <Route path="/financeiro" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.dashboard"><DashboardFinanceiro /></RoleProtectedRoute>} />
            <Route path="/financeiro/lancamentos" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.lancamentos"><Lancamentos /></RoleProtectedRoute>} />
            <Route path="/financeiro/importar" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro']} moduleKey="financeiro" submoduleKey="financeiro.lancamentos"><ImportarFinanceiro /></RoleProtectedRoute>} />
            <Route path="/financeiro/fluxo-caixa" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.fluxo_caixa"><FluxoCaixa /></RoleProtectedRoute>} />
            <Route path="/financeiro/relatorios" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.relatorios"><RelatoriosFinanceiros /></RoleProtectedRoute>} />
            <Route path="/financeiro/vencimentos" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.vencimentos"><Vencimentos /></RoleProtectedRoute>} />
            <Route path="/financeiro/contas-pagar" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.contas_pagar"><ContasPagar /></RoleProtectedRoute>} />
            <Route path="/financeiro/contas-receber" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.contas_receber"><ContasReceber /></RoleProtectedRoute>} />
            <Route path="/financeiro/conciliacao" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro']} moduleKey="financeiro" submoduleKey="financeiro.conciliacao"><ConciliacaoBancaria /></RoleProtectedRoute>} />
            <Route path="/financeiro/orcamentos" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro']} moduleKey="financeiro" submoduleKey="financeiro.orcamentos"><Orcamentos /></RoleProtectedRoute>} />
            <Route path="/financeiro/centros-custo" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro']} moduleKey="financeiro" submoduleKey="financeiro.centros_custo"><CentrosCusto /></RoleProtectedRoute>} />
            <Route path="/financeiro/dre" element={<RoleProtectedRoute allowedRoles={['admin', 'financeiro', 'logistica']} moduleKey="financeiro" submoduleKey="financeiro.dre"><DRE /></RoleProtectedRoute>} />

            {/* === VENDAS === */}
            <Route path="/vendas" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'financeiro']} moduleKey="vendas"><DashboardVendas /></RoleProtectedRoute>} />
            <Route path="/producao" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="producao" submoduleKey="producao.dashboard"><ProducaoDashboard /></RoleProtectedRoute>} />
            <Route path="/producao/processar" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="producao" submoduleKey="producao.processar"><ProducaoProcessar /></RoleProtectedRoute>} />
            <Route path="/producao/lotes" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="producao" submoduleKey="producao.lotes"><ProducaoLotes /></RoleProtectedRoute>} />
            <Route path="/producao/fichas" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="producao" submoduleKey="producao.fichas"><ProducaoFichas /></RoleProtectedRoute>} />
            <Route path="/logistica/entrada-materia-prima" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="logistica" submoduleKey="logistica.estoque"><EntradaMateriaPrima /></RoleProtectedRoute>} />
            <Route path="/vendas/pdv" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="vendas"><PDV /></RoleProtectedRoute>} />
            <Route path="/vendas/historico" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'financeiro']} moduleKey="vendas"><HistoricoVendas /></RoleProtectedRoute>} />
            <Route path="/vendas/compradores" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'financeiro']} moduleKey="vendas"><Compradores /></RoleProtectedRoute>} />
            <Route path="/vendas/produtos" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica']} moduleKey="vendas"><ProdutosVendas /></RoleProtectedRoute>} />
            <Route path="/vendas/relatorios" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'financeiro']} moduleKey="vendas"><RelatoriosVendas /></RoleProtectedRoute>} />

            {/* === MANUTENÇÃO === */}
            <Route path="/manutencao" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><DashboardManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/cadastro" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><CadastroManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/listagem" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao', 'solicitante', 'visualizador']} moduleKey="manutencao"><ListagemManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/solicitacao-os" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao', 'solicitante']} moduleKey="manutencao"><SolicitacaoOS /></RoleProtectedRoute>} />
            <Route path="/manutencao/chamados" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><ChamadosManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/empresas" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><EmpresasAtendidas /></RoleProtectedRoute>} />
            <Route path="/manutencao/maquinas" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><MaquinasManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/pmoc" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><PmocManutencao /></RoleProtectedRoute>} />
            <Route path="/manutencao/pmoc/preencher" element={<RoleProtectedRoute allowedRoles={['admin', 'logistica', 'manutencao']} moduleKey="manutencao"><PmocPreencher /></RoleProtectedRoute>} />

            {/* === BENEFÍCIOS === */}
            <Route path="/beneficios" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro', 'visualizador']}><DashboardBeneficios /></RoleProtectedRoute>} />
            <Route path="/beneficios/cadastro" element={<RoleProtectedRoute allowedRoles={['admin', 'rh']}><CadastroBeneficios /></RoleProtectedRoute>} />
            <Route path="/beneficios/vinculo" element={<RoleProtectedRoute allowedRoles={['admin', 'rh']}><VinculoBeneficios /></RoleProtectedRoute>} />
            <Route path="/beneficios/controle-mensal" element={<RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro']}><ControleMensalBeneficios /></RoleProtectedRoute>} />
            <Route path="/folha" element={<EmailRestrictedRoute allowedEmails={['teste@invex.com']}><RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro']}><DashboardFolha /></RoleProtectedRoute></EmailRestrictedRoute>} />
            <Route path="/folha/configuracao" element={<EmailRestrictedRoute allowedEmails={['teste@invex.com']}><RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro']}><ConfiguracaoFolha /></RoleProtectedRoute></EmailRestrictedRoute>} />
            <Route path="/folha/simulacao" element={<EmailRestrictedRoute allowedEmails={['teste@invex.com']}><RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro']}><SimulacaoFolha /></RoleProtectedRoute></EmailRestrictedRoute>} />
            <Route path="/folha/historico" element={<EmailRestrictedRoute allowedEmails={['teste@invex.com']}><RoleProtectedRoute allowedRoles={['admin', 'rh', 'financeiro']}><HistoricoFolha /></RoleProtectedRoute></EmailRestrictedRoute>} />

            <Route path="/changelog" element={<RoleProtectedRoute allowedRoles={['superadm', 'admin', 'solicitante', 'logistica', 'rh', 'financeiro', 'visualizador', 'usuario almox', 'manutencao', 'fitness', 'clinica']}><Changelog /></RoleProtectedRoute>} />
            <Route path="/gestao-downloads" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoDownloads /></RoleProtectedRoute>} />
            <Route path="/download" element={<Institucional />} />
            <Route path="/gestao-rotina" element={<Navigate to="/gestao-contas-apps" replace />} />
            <Route path="/gestao-contas-apps" element={<RoleProtectedRoute allowedRoles={['superadm']}><ContasApps /></RoleProtectedRoute>} />
            <Route path="/rotina/entrar" element={<RotinaLogin />} />
            <Route path="/rotina" element={<RotinaApp />} />

            {/* === INVEX FINANÇAS — produto pessoal independente do Financeiro empresarial === */}
            <Route path={FINANCAS_LOGIN_PATH} element={<FinancasLogin />} />
            <Route path={FINANCAS_APP_PATH} element={<FinancasApp />} />
            <Route path={FINANCAS_LEGACY_LOGIN_PATH} element={<LegacyFinancasRedirect to={FINANCAS_LOGIN_PATH} />} />
            <Route path={FINANCAS_LEGACY_APP_PATH} element={<LegacyFinancasRedirect to={FINANCAS_APP_PATH} />} />
            <Route path="/gestao-suporte" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoSuporte /></RoleProtectedRoute>} />
            <Route path="/gestao-changelog" element={<RoleProtectedRoute allowedRoles={['superadm']}><GestaoChangelog /></RoleProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          <ChangelogModal />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
