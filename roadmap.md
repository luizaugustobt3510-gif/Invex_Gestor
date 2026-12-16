# Roadmap

## Páginas públicas para pagamentos
- [x] Criar Termos, Privacidade, Reembolso e Preços públicos
- [x] Adicionar links nas telas de acesso e verificar acesso sem login

## Revisão e receita da anamnese
- [x] Edição de anamnese concluída abre diretamente na revisão
- [x] Botão para encerrar a edição de uma resposta e voltar à revisão sem percorrer todas
- [x] Adicionar receita à anamnese já gerada pelo prontuário
- [x] Validar abertura e navegação com conta de enfermagem sem alterar dados clínicos; salvamento/PDF reutilizado não reexecutado

## Mapas anatômicos configuráveis
- [x] Tabelas, acessos e armazenamento das imagens
- [x] Editor administrativo de mapas e áreas
- [x] Seleção múltipla na anamnese e avanço corrigido
- [x] Imagem no PDF: correção do download da figura (evita bloqueio de origem cruzada)

## Financeiro
- [x] Importar entradas e saídas de um mês por planilha (modelo + conferência)
- [x] Vendas e ordens de compra gerando lançamentos automáticos
- [x] Super Admin: atalho "Convidar / Criar Usuário" no menu

## Acessos
- [ ] Revisão: nenhum usuário vê dados de outra empresa nem módulos sem acesso
- [ ] Admin de setor: altera tudo do próprio setor; ações exclusivas de admin da empresa continuam só com o admin
- [x] Usuários criados por convite/nome de usuário aparecendo na Gestão de Usuários

## Interface
- [x] Botão "Sair" vermelho na barra superior; item "Sair" removido do fim do menu lateral
- [x] Botão de ajuda quadrado na barra superior, ao lado do "Sair"

## Invex Fitness Premium
- [x] Remover "Metas de hoje" da tela inicial
- [x] Ilustrações dos exercícios pelo nome
- [x] Premium x Gratuito (treino inteligente, evolução, alimentação, emagrecimento limitado, medalhas)
- [x] Assinatura no app (R$ 25,90/mês, R$ 259/ano, 3 dias grátis) e Premium manual pelo Super Admin

## Invex Finanças (produto pessoal independente em /financas)
- [x] Tabelas personal_* com acesso só do dono (+ leitura de quem recebeu compartilhamento)
- [x] Premium (R$ 25,90/mês ou R$ 259/ano, 3 dias grátis) com assinatura e liberação manual pelo Super Admin
- [x] Login próprio "Invex Finanças" (e-mail e Google), tema natalino só em dezembro
- [x] Painel: lançamentos, marcar pago, parcelado/recorrente, teto por categoria, categorias
- [x] Premium: projeção 6 meses, calendário com mapa de calor, pessoas, compartilhar e DRE pessoal
- [x] Rota própria fora do Financeiro empresarial, sem link no menu do Gestor; endereços antigos redirecionam e preços continuam públicos

## Invex Finanças — melhorias (nov/2026)
- [x] Adicionar/editar categorias e subcategorias (padrões visíveis e editáveis)
- [x] Botão "marcar como pago" maior
- [x] Fixar lançamento no topo
- [x] DRE pessoal (Premium)
- [x] Cor em lançamento não pago (amarelo, laranja, vermelho)
- [x] Calculadora flutuante com histórico
- [x] Dicas financeiras

## Finanças: caixinhas
- [x] Guardar receita numa caixinha pela edição (com opção para toda a série), fora do saldo livre
- [x] Meta por caixinha e gráfico de metas

## Produção, estoque e vendas integrados (nov/2026)
- [x] Editar preço do material
- [x] Produção como módulo próprio no menu (fora de Vendas)
- [x] Entrada de matéria-prima em Logística > Estoque, abaixo de Cadastrar Material
- [x] Produção: Visão geral com indicadores e gráficos, Processar, Lotes e rastreio, Fichas técnicas
- [x] Matéria-prima com cartão próprio e completo no dashboard (clique abre opções de produção)
- [x] Produtos finais no dashboard, disponíveis para venda
- [x] Consumo/venda/produção descontam estoque; zerado vira crítico
- [x] Corrigir seleção de produto processado que fecha sozinha
- [x] Cards de material comum proporcionais (mesma altura, bloco de dados na base); cards completos de MP/PF só para quem tem Produção e Vendas

## Vendas — compradores, lotes e unidades (nov/2026)
- [x] Cadastro de compradores com avaliação e análise (como fornecedores) + consumidor não identificado
- [x] PDV: escolher comprador, lote (data de produção/validade), vender do lote mais antigo, quantidade digitada
- [x] Unidades (un, kg, t, pacote...) respeitadas na venda, produção e entrada de matéria-prima
- [x] Funcionar sem Produção/Logística/Financeiro: produtos e lotes dentro de Vendas, financeiro gerado no servidor
- [x] Histórico: comprador, lotes por item e cancelamento num único passo no servidor

## Fitness — uso no celular
- [x] Registros de hidratação, humor e sono em ícones flutuantes com janelas
- [x] Evolução, Alimentação e Emagrecer no topo; Histórico apenas pelo Perfil
- [x] Histórico com período por datas
- [x] Treino mais limpo, exercício em janela de foco e Cancelar ao lado de Pausar
- [x] Verificar navegação e treino no celular

## Manutenção: chamados e PMOC
- [x] Cores por situação no painel e no acompanhamento do chamado
- [x] Cadastro de opções próprias de problemas por empresa atendida, sem opções padrão
- [x] Testar configuração e exibição no portal
- [x] Banco: empresas atendidas, máquinas, chamados, PMOC e assinaturas
- [x] Empresas atendidas com link exclusivo de chamados
- [x] Máquinas com etiqueta QR e histórico
- [x] Portal público de chamados (link da empresa e QR da máquina) com acompanhamento
- [x] Painel de chamados em tempo real (aceitar, recusar, pendente retorno, arquivar)
- [x] PMOC: escanear, preencher, assinar individual ou em lote
- [ ] Foto no chamado aberto pelo link (não incluída nesta primeira versão)

## Login dos apps pessoais
- [x] Apenas uma sessão ativa entre Fitness, Rotina e Finanças, preservando o Gestor
- [x] Verificar novo login, sessão antiga, recarga e troca de app com dois navegadores e respostas simuladas
