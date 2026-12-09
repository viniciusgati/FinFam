/**
 * Manual de uso do FinFam renderizado em `/ajuda`.
 *
 * Conteúdo puro (sem banco, rede, DOM ou `new Date()`), no mesmo padrão de
 * `glossary.ts`: a página e o componente `HelpManual` apenas renderizam estes
 * dados. As descrições seguem o comportamento atual do app e a
 * `docs/SPEC.md` §§3–6; fórmulas e conceitos ficam no glossário.
 *
 * Os prints vivem em `public/docs/screens/` e são regenerados conforme
 * `docs/PRINTS_AJUDA.md`. `help.test.ts` garante que cada arquivo existe e é
 * um PNG válido.
 */

export type HelpSectionId =
  | "login"
  | "dashboard"
  | "entradas"
  | "saidas"
  | "gastos"
  | "compras"
  | "cartoes"
  | "historico"
  | "configuracoes"
  | "ajuda"
  | "offline";

export interface HelpField {
  label: string;
  description: string;
}

export interface HelpScreenshot {
  /** Sempre um caminho local: `/docs/screens/<arquivo>.png`. */
  src: string;
  /** Texto alternativo descritivo (nunca vazio). */
  alt: string;
  /** Viewport de captura (largura em px). */
  width: number;
  /** Viewport de captura (altura em px). */
  height: number;
  /** Legenda visível; quando ausente, a UI usa o `alt`. */
  caption?: string;
}

export interface HelpSection {
  id: HelpSectionId;
  title: string;
  route: string;
  /** "Objetivo" */
  purpose: string;
  /** "Como acessar" */
  access: string;
  /** "Passo a passo" (mínimo de 3 passos). */
  steps: readonly string[];
  /** Campos de formulário/consulta da tela. */
  fields: readonly HelpField[];
  /** Botões, links e ações disponíveis. */
  actions: readonly HelpField[];
  /** O que aparece sem dados. */
  emptyStates: readonly string[];
  /** O que aparece em falha/validação. */
  errorStates: readonly string[];
  tip: string;
  screenshots: readonly HelpScreenshot[];
}

export const HELP_TITLE = "Ajuda";
export const HELP_INDEX_ID = "indice-manual";
export const HELP_INDEX_TITLE = "Índice do manual";
export const HELP_GETTING_STARTED_TITLE = "Antes de começar";
export const HELP_GLOSSARY_ID = "glossario";
export const HELP_GLOSSARY_TITLE = "Glossário";
export const HELP_SECTION_PREFIX = "tela-";

/** Rótulos visíveis do manual (testados literalmente, sem snapshot). */
export const HELP_LABELS = {
  purpose: "Objetivo",
  access: "Como acessar",
  steps: "Passo a passo",
  fields: "Campos e ações",
  states: "Estados vazios e de erro",
  empty: "Estado vazio",
  error: "Erro",
  tip: "Dica",
  backToIndex: "Voltar ao índice",
  route: "Rota",
} as const;

/** Navegação, instalação do PWA, saída e tema. */
export const HELP_GETTING_STARTED: readonly HelpField[] = [
  {
    label: "Navegação no celular",
    description:
      "Abaixo dos 768 px, a barra inferior mostra Início, Gastos, Entradas e Cartões. O botão Mais abre o menu completo (#app-menu) com todas as telas e Sair; o menu fecha ao escolher um item, com Escape ou no botão Fechar menu.",
  },
  {
    label: "Navegação no desktop",
    description:
      "A partir de 768 px, o trilho lateral lista todas as telas e pode ser recolhido. A preferência de recolhido/expandido fica lembrada neste dispositivo.",
  },
  {
    label: "Instalar app (PWA)",
    description:
      "O botão Instalar app aparece na barra do celular e no rodapé do menu do desktop quando o navegador oferece a instalação; ele dispara o diálogo nativo. No iPhone/Safari, use o menu do navegador e escolha Adicionar à Tela de Início. Depois de instalado, o botão some.",
  },
  {
    label: "Sair",
    description:
      "O botão Sair no rodapé do menu encerra a sessão da família e leva para /login. Não há usuários separados: todos usam as mesmas credenciais do FinFam.",
  },
  {
    label: "Tema e cor de destaque",
    description:
      "Em /configuracoes escolha o tema Sistema, Claro ou Escuro e a cor de destaque. O tema muda as cores do app; a preferência fica salva neste dispositivo e não altera os dados da família.",
  },
];

export const HELP_SECTION_IDS: readonly HelpSectionId[] = [
  "login",
  "dashboard",
  "entradas",
  "saidas",
  "gastos",
  "compras",
  "cartoes",
  "historico",
  "configuracoes",
  "ajuda",
  "offline",
];

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: "login",
    title: "Login",
    route: "/login",
    purpose:
      "Autenticar a família com as credenciais configuradas em FINFAM_USER e FINFAM_PASS antes de acessar os dados financeiros.",
    access:
      "Abra a URL do app sem sessão: o middleware redireciona para /login. Ele também é o destino do botão Sair.",
    steps: [
      "Preencha o campo Usuário com o login da família.",
      "Preencha o campo Senha.",
      "Toque em Entrar e aguarde o botão mostrar Entrando...",
      "Ao concluir, o app abre o dashboard em /.",
    ],
    fields: [
      {
        label: "Usuário",
        description:
          "Login da família definido em FINFAM_USER (identificador login-user).",
      },
      {
        label: "Senha",
        description:
          "Senha definida em FINFAM_PASS (identificador login-pass).",
      },
    ],
    actions: [
      {
        label: "Entrar",
        description:
          "Envia as credenciais para POST /api/auth/login e, se estiverem corretas, abre o dashboard.",
      },
    ],
    emptyStates: [
      "No primeiro acesso o formulário aparece vazio, com o convite Acesso da família.",
    ],
    errorStates: [
      "Credencial inválida: mensagem em role=\"alert\" abaixo dos campos.",
      "Serviço sem configuração: Serviço indisponível: falta configurar o FinFam. Avise quem administra o FinFam.",
      "Falha de rede: Erro de conexão. Tente novamente.",
    ],
    tip: "As credenciais são únicas para a família; quem administra o FinFam define os valores FINFAM_* no ambiente.",
    screenshots: [
      {
        src: "/docs/screens/login.png",
        alt: "Tela de login do FinFam com campos Usuário e Senha e botão Entrar.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "dashboard",
    title: "Dashboard",
    route: "/",
    purpose:
      "Mostrar a situação do ciclo financeiro: percentual da renda consumida, valores do ciclo, diária, projeção, comparação com meses anteriores e atalhos de lançamento.",
    access:
      "Toque em Início na barra do celular ou em Dashboard no menu do desktop. É a tela aberta após o login.",
    steps: [
      "Confira o ciclo no seletor de mês (o título mostra a janela exibida).",
      "Leia o card principal: percentual, Renda do ciclo, Já consumido, Ainda disponível ou Estourado em e Projeção até o fim do ciclo.",
      "Use Lançar para registrar uma despesa ou entrada rápida e Ajustar fatura para corrigir o total de um cartão.",
      "Revise os cards de apoio: Para onde vai a renda, Consumo por dia, Gastos por categoria, meta de economia e avisos de ritmo.",
      "Navegue para meses anteriores ou para a prévia do próximo ciclo pelo seletor de mês.",
    ],
    fields: [
      {
        label: "Mês do ciclo",
        description:
          "Seletor com mês anterior, campo de mês e próximo mês (desabilitado ao chegar no ciclo atual).",
      },
      {
        label: "Modo de consumo",
        description:
          "Alterna entre Renda do ciclo e Orçamento variável para ler o mesmo card em bases diferentes.",
      },
      {
        label: "Despesa ou Entrada (Lançar)",
        description:
          "Formulário rápido com tipo, forma de pagamento (Dinheiro/PIX ou cartão), data, descrição, valor e categoria.",
      },
      {
        label: "Cartão, Total-alvo e Observação (Ajustar fatura)",
        description:
          "Formulário rápido para definir o total da fatura do cartão; a observação é obrigatória quando o total diminui.",
      },
    ],
    actions: [
      {
        label: "Lançar",
        description:
          "Abre o QuickExpenseModal para registrar uma despesa ou entrada sem sair do dashboard.",
      },
      {
        label: "Ajustar fatura",
        description:
          "Abre o QuickCardAdjustmentModal para alinhar o total da fatura de um cartão.",
      },
      {
        label: "Saiba mais",
        description:
          "Abre o termo correspondente no glossário de /ajuda (ciclo, percentual consumido, diária, meta).",
      },
      {
        label: "Ver todos",
        description:
          "No resumo da lista de compras, leva para /compras.",
      },
      {
        label: "Cadastrar entradas / Registrar gastos",
        description:
          "Atalhos dos estados vazios para completar os dados do ciclo.",
      },
      {
        label: "Tentar novamente",
        description: "Recarrega o dashboard quando a leitura do banco falha.",
      },
    ],
    emptyStates: [
      "Sem renda cadastrada: Sem dados ainda, com o atalho Cadastrar entradas.",
      "Renda cadastrada, sem gastos: Renda cadastrada, sem gastos, com o atalho Registrar gastos.",
      "O card da lista de compras só aparece quando há itens ativos.",
    ],
    errorStates: [
      "Não foi possível carregar seus dados. Tente novamente., com o botão Tentar novamente.",
      "Ciclo futuro: aviso Ciclo futuro com os números tratados como previsão.",
    ],
    tip: "Se o ciclo começa em um dia diferente do dia 1, a moldura do dashboard não é o mês calendário; use o seletor para rever meses fechados e a prévia do próximo ciclo.",
    screenshots: [
      {
        src: "/docs/screens/dashboard.png",
        alt: "Dashboard com percentual de renda consumida, valores do ciclo e ações rápidas.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "entradas",
    title: "Entradas",
    route: "/entradas",
    purpose:
      "Cadastrar as entradas fixas que se repetem todo mês e as entradas avulsas que compõem a renda do ciclo.",
    access:
      "Toque em Entradas na barra do celular ou em Entradas no menu do desktop.",
    steps: [
      "Cadastre ou edite uma entrada fixa com nome, valor, dia de recebimento e, se quiser, início e fim da vigência.",
      "Use Desativar ou Reativar para tirar uma entrada do cálculo sem excluí-la.",
      "Escolha o mês e lance uma entrada avulsa com descrição, valor e data.",
      "Exclua uma entrada avulsa pela lista do mês.",
      "Confira o aviso de Mês futuro ao navegar para um mês que ainda não começou.",
    ],
    fields: [
      {
        label: "Nome",
        description: "Identificação da entrada fixa (ex.: Salário).",
      },
      {
        label: "Valor (R$)",
        description: "Valor recebido, em reais.",
      },
      {
        label: "Dia de recebimento",
        description: "Dia do mês entre 1 e 31 em que a entrada cai.",
      },
      {
        label: "Início/Fim da vigência",
        description:
          "Meses opcionais no formato AAAA-MM para limitar a recorrência.",
      },
      {
        label: "Mês, Descrição, Valor e Data (avulsa)",
        description:
          "Campos da entrada avulsa; ela conta apenas no mês selecionado.",
      },
    ],
    actions: [
      {
        label: "Cadastrar entrada / Salvar alterações",
        description: "Grava a entrada fixa nova ou a edição em andamento.",
      },
      {
        label: "Desativar / Reativar",
        description:
          "Alterna a entrada fixa sem apagar o histórico; o item fica marcado como inativo.",
      },
      {
        label: "Salvar entrada",
        description: "Lança a entrada avulsa no mês escolhido.",
      },
      {
        label: "Excluir",
        description: "Remove uma entrada avulsa da lista do mês.",
      },
    ],
    emptyStates: [
      "Nenhuma entrada cadastrada ainda.",
      "Nenhuma entrada avulsa em {mês}. Lance a primeira.",
    ],
    errorStates: [
      "Validação de nome, valor, dia ou mês com mensagem junto ao campo.",
      "Mês futuro: aviso de que lançamentos avulsos ficam indisponíveis.",
      "Falha de carga, salvamento ou exclusão com banner de erro e opção de tentar novamente.",
    ],
    tip: "Entradas fixas valem para todos os meses (respeitando início e fim); avulsas contam só no mês selecionado.",
    screenshots: [
      {
        src: "/docs/screens/entradas.png",
        alt: "Tela de entradas com lista de entradas fixas e formulário de entrada avulsa.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "saidas",
    title: "Saídas fixas",
    route: "/saidas",
    purpose:
      "Manter as contas fixas que vencem em cada ciclo, com categoria e período de vigência.",
    access:
      "No celular, abra Mais e escolha Saídas fixas; no desktop, use Saídas fixas no menu lateral.",
    steps: [
      "Cadastre ou edite a conta com nome, valor, dia de vencimento, categoria e, se quiser, início e fim da vigência.",
      "Use Desativar ou Reativar para suspender uma conta sem excluí-la.",
      "Confira os avisos de término próximo exibidos nos itens.",
      "Revise a lista de saídas ativas usada no cálculo do ciclo.",
    ],
    fields: [
      {
        label: "Nome",
        description: "Identificação da conta fixa (ex.: Aluguel).",
      },
      {
        label: "Valor (R$)",
        description: "Valor da conta em reais.",
      },
      {
        label: "Dia de vencimento",
        description: "Dia do mês entre 1 e 31 em que a conta vence.",
      },
      {
        label: "Categoria (opcional)",
        description:
          "Categoria com sugestões das já usadas (ex.: Moradia, Casa).",
      },
      {
        label: "Início/Fim da vigência",
        description:
          "Meses opcionais no formato AAAA-MM para despesas temporárias.",
      },
    ],
    actions: [
      {
        label: "Cadastrar saída / Salvar alterações",
        description: "Grava a saída fixa nova ou a edição em andamento.",
      },
      {
        label: "Desativar / Reativar",
        description: "Liga ou desliga a conta no cálculo do ciclo.",
      },
      {
        label: "Saiba mais",
        description: "Abre o glossário para os conceitos usados pela tela.",
      },
    ],
    emptyStates: ["Nenhuma saída fixa cadastrada ainda."],
    errorStates: [
      "Validação de nome, valor, dia e vigência com mensagem junto ao campo.",
      "Falha ao carregar as saídas: Não foi possível carregar as saídas. Tente novamente.",
      "Falha ao salvar: Não foi possível salvar. Tente novamente.",
      "Aviso de término próximo quando a vigência está perto do fim.",
    ],
    tip: "Cadastre a fatura do cartão em Cartões, não como saída fixa; use início e fim para despesas temporárias.",
    screenshots: [
      {
        src: "/docs/screens/saidas.png",
        alt: "Tela de saídas fixas com aluguel, energia, internet e formulário de cadastro.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "gastos",
    title: "Gastos avulsos",
    route: "/gastos",
    purpose:
      "Lançar e acompanhar os gastos variáveis do dia a dia, filtrando por mês, busca, categoria, forma de pagamento e status.",
    access:
      "Toque em Gastos na barra do celular ou em Gastos avulsos no menu do desktop.",
    steps: [
      "Escolha o mês no seletor.",
      "Preencha Descrição, Valor, Data, Categoria (opcional), Forma de pagamento e marque Pago se o dinheiro já saiu.",
      "Salve o gasto e ajuste o status pela ação Marcar como pago na tabela.",
      "Filtre por busca, categoria, forma de pagamento ou status; remova filtros pelos chips ou por Limpar filtros.",
      "Edite ou exclua um gasto pela lista do mês.",
    ],
    fields: [
      {
        label: "Mês",
        description: "Mês consultado; lançamentos fora dele não aparecem.",
      },
      {
        label: "Buscar por descrição",
        description: "Filtra a lista pelo texto digitado.",
      },
      {
        label: "Categoria",
        description: "Filtro Todas ou uma categoria específica.",
      },
      {
        label: "Forma de pagamento",
        description:
          "Filtro e formulário com Dinheiro, Débito, PIX e Crédito.",
      },
      {
        label: "Status",
        description: "Filtro Todos, Em aberto ou Pago.",
      },
      {
        label: "Descrição, Valor, Data, Categoria e Pago",
        description: "Campos do formulário de lançamento.",
      },
    ],
    actions: [
      {
        label: "Salvar / Cancelar",
        description: "Grava o lançamento novo ou a edição e limpa o formulário.",
      },
      {
        label: "Editar",
        description: "Carrega o gasto no formulário para alteração.",
      },
      {
        label: "Excluir",
        description: "Remove o gasto após confirmação.",
      },
      {
        label: "Marcar como pago",
        description: "Muda o status do gasto de Em aberto para Pago.",
      },
      {
        label: "Limpar filtros",
        description: "Desfaz todos os filtros ativos de uma vez.",
      },
    ],
    emptyStates: [
      "Nenhum gasto em {mês}. Lance o primeiro.",
      "Nenhum gasto corresponde aos filtros escolhidos.",
    ],
    errorStates: [
      "Não foi possível carregar os gastos., com Tentar novamente.",
      "Mês futuro: aviso de que o mês ainda não começou.",
      "Validação de descrição, valor e data; falhas de salvamento, exclusão ou marcação.",
    ],
    tip: "Para compras no cartão que devem entrar na fatura, use Cartões; aqui o foco é o gasto avulso e o controle de pago/em aberto.",
    screenshots: [
      {
        src: "/docs/screens/gastos.png",
        alt: "Tela de gastos avulsos com filtros, formulário de lançamento e lista do mês.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "compras",
    title: "Lista de compras",
    route: "/compras",
    purpose:
      "Registrar o que está acabando, estimar preços e planejar o impacto no orçamento do ciclo antes de ir ao mercado.",
    access:
      "No celular, abra Mais e escolha Lista de compras; no desktop, use Lista de compras no menu lateral.",
    steps: [
      "Adicione o primeiro item com Nome, Classificação (Essencial ou Desejável), Quantidade e, se quiser, Categoria e Preço unitário.",
      "Use Pesquisar preço para consultar o valor ou Informar preço para digitar manualmente e Salvar preço.",
      "Marque o item como comprado quando ele já estiver na sacola.",
      "Exclua itens que não fazem mais parte da lista.",
      "Acompanhe o card da lista no dashboard quando houver itens ativos.",
    ],
    fields: [
      {
        label: "Nome",
        description: "Item que está acabando (ex.: Leite).",
      },
      {
        label: "Classificação",
        description: "Essencial ou Desejável.",
      },
      {
        label: "Quantidade",
        description: "Número entre 1 e 999.",
      },
      {
        label: "Categoria (opcional)",
        description: "Categoria do item (ex.: Alimentação).",
      },
      {
        label: "Preço unitário (R$, opcional)",
        description: "Preço estimado ou informado manualmente.",
      },
    ],
    actions: [
      {
        label: "Adicionar item",
        description: "Inclui o item na lista ativa.",
      },
      {
        label: "Pesquisar preço / Informar preço / Salvar preço",
        description:
          "Consulta o preço quando disponível ou grava um valor digitado à mão.",
      },
      {
        label: "Marcar como comprado",
        description: "Move o item para comprado e tira da lista ativa.",
      },
      {
        label: "Excluir",
        description: "Remove o item da lista.",
      },
    ],
    emptyStates: [
      "Sua lista de compras está vazia. Adicione o primeiro item no formulário acima.",
      "Sem preço estimado para itens que ainda não têm valor.",
      "Itens Desejáveis podem aparecer como adiados no resumo do dashboard.",
    ],
    errorStates: [
      "Não encontramos preços para este item. quando a busca não retorna resultado.",
      "Pesquisa indisponível (503) quando o provedor de preços não está configurado.",
      "Falhas de inclusão, exclusão ou gravação de preço com banner de erro.",
    ],
    tip: "Essenciais entram no planejamento; Desejáveis podem aparecer como adiado e o card do dashboard só existe quando há itens ativos. O seed não cria itens: a tela abre vazia de propósito.",
    screenshots: [
      {
        src: "/docs/screens/compras.png",
        alt: "Lista de compras vazia com formulário para adicionar o primeiro item.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "cartoes",
    title: "Cartões",
    route: "/cartoes",
    purpose:
      "Gerenciar cartões, compras parceladas, faturas por competência, limite disponível e importação de CSV.",
    access:
      "Toque em Cartões na barra do celular ou em Cartões no menu do desktop.",
    steps: [
      "Cadastre um cartão com nome, limite, dia de fechamento, dia de vencimento e cor.",
      "Navegue por mês e por cartão; a fatura mostrada é a da competência escolhida.",
      "Lance uma compra com descrição, valor, data, parcelas e categoria.",
      "Use Definir total da fatura para alinhar o total e, se precisar, importe o CSV do Nubank pré-visualizando antes de substituir a competência.",
      "Confira o extrato, o total do mês e as próximas parcelas; desative ou reative o cartão quando necessário.",
    ],
    fields: [
      {
        label: "Fatura de {mês}",
        description: "Competência exibida, com setas de mês e atalhos de teclado.",
      },
      {
        label: "Nome, Limite, Fechamento, Vencimento e Cor",
        description: "Campos do cadastro de cartão.",
      },
      {
        label: "Descrição, Valor, Data, Parcelas e Categoria",
        description: "Campos do lançamento de compra.",
      },
      {
        label: "Total-alvo e Observação da devolução",
        description:
          "Campos do ajuste da fatura; a observação é obrigatória quando o total diminui.",
      },
    ],
    actions: [
      {
        label: "Lançar compra",
        description: "Abre o formulário de compra no cartão selecionado.",
      },
      {
        label: "Definir total da fatura",
        description:
          "Cria um lançamento de ajuste para o total-alvo informado.",
      },
      {
        label: "Importar CSV",
        description:
          "Lê o CSV do Nubank, mostra a pré-visualização e substitui a competência escolhida.",
      },
      {
        label: "Editar / Desativar / Reativar",
        description: "Ações do cartão e das compras já lançadas.",
      },
      {
        label: "Saiba mais",
        description: "Abre o glossário de competência e limite disponível.",
      },
    ],
    emptyStates: [
      "Nenhum cartão cadastrado ainda, com o botão Cadastrar cartão.",
      "Nenhuma parcela deste cartão cai em {mês}.",
    ],
    errorStates: [
      "Não foi possível carregar cartões e compras. Tente novamente., com Tentar novamente.",
      "Validação de nome, limite, dias, valor, data e parcelas.",
      "Falhas de salvamento, exclusão, ajuste ou importação com banner de erro.",
    ],
    tip: "O dia de fechamento define a competência; no dashboard a compra no cartão conta pela data da compra. Importar CSV substitui a competência: pré-visualize antes.",
    screenshots: [
      {
        src: "/docs/screens/cartoes.png",
        alt: "Tela de cartões com fatura do mês, cartão principal, extrato e ações.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "historico",
    title: "Histórico",
    route: "/historico",
    purpose:
      "Comparar meses fechados, consumo, média diária, categorias e tendência ao longo do tempo.",
    access:
      "No celular, abra Mais e escolha Histórico; no desktop, use Histórico no menu lateral.",
    steps: [
      "Escolha o mês no seletor de mês.",
      "Leia o gráfico Evolução dos meses e a tabela com Mês, Consumo e Média diária.",
      "Compare as categorias do período para entender onde o dinheiro foi gasto.",
      "Use Tentar novamente se a leitura falhar.",
    ],
    fields: [
      {
        label: "Mês",
        description: "Mês de referência do histórico, com anterior e próximo.",
      },
    ],
    actions: [
      {
        label: "Mês anterior / Próximo mês",
        description:
          "Navega entre os meses; o próximo fica limitado ao mês corrente.",
      },
      {
        label: "Tentar novamente",
        description: "Recarrega os dados quando ocorre falha de leitura.",
      },
    ],
    emptyStates: [
      "Ainda não há meses anteriores registrados.",
      "Sem gastos por categoria na janela.",
      "Registre ao menos 2 meses para ver a tendência.",
      "Sem dados para exibir no período.",
    ],
    errorStates: [
      "Não foi possível carregar seus dados. Tente novamente.",
    ],
    tip: "Meses fechados usam snapshots e o mês corrente é ao vivo. O histórico ajuda a comparar padrões, não a prever o futuro.",
    screenshots: [
      {
        src: "/docs/screens/historico.png",
        alt: "Histórico mensal com seletor de mês, gráfico de evolução e tabela.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "configuracoes",
    title: "Configurações",
    route: "/configuracoes",
    purpose:
      "Ajustar aparência, início do ciclo financeiro, meta de economia e baixar uma cópia dos dados.",
    access:
      "No celular, abra Mais e escolha Configurações; no desktop, use Configurações no menu lateral.",
    steps: [
      "Escolha o tema Sistema, Claro ou Escuro e a cor de destaque.",
      "Defina o dia de início do ciclo financeiro entre 1 e 28.",
      "Informe, se quiser, a meta de economia por ciclo e toque em Salvar.",
      "Baixe todos os dados em JSON ou uma tabela específica em CSV.",
    ],
    fields: [
      {
        label: "Tema",
        description: "Sistema acompanha o aparelho; Claro e Escuro fixam a escolha.",
      },
      {
        label: "Cor de destaque",
        description:
          "Muda ações, foco, links e seleção sem alterar as cores de situação.",
      },
      {
        label: "Dia de início do ciclo financeiro",
        description: "Entre 1 e 28; combina com o dia de fechamento do cartão.",
      },
      {
        label: "Meta de economia por ciclo (opcional)",
        description: "Meta em reais; em branco significa sem meta.",
      },
    ],
    actions: [
      {
        label: "Salvar",
        description: "Grava o dia do ciclo e a meta da família.",
      },
      {
        label: "Baixar tudo (JSON)",
        description:
          "Baixa a cópia completa dos dados; o arquivo é gerado localmente.",
      },
      {
        label: "CSV por tabela",
        description: "Baixa uma tabela por vez, com valores em reais.",
      },
    ],
    emptyStates: [
      "Meta em branco significa sem meta cadastrada.",
      "Tabelas sem registros geram um CSV apenas com o cabeçalho.",
    ],
    errorStates: [
      "Erro de carga deixa o formulário somente leitura e mostra Tentar novamente.",
      "Informe um valor de meta válido. e Não foi possível salvar. Tente novamente.",
      "Sua sessão expirou. Entre novamente para baixar seus dados. ou Não foi possível gerar a exportação. Tente novamente.",
    ],
    tip: "Use o dia de fechamento do cartão como início do ciclo para alinhar a leitura. A exportação é local e não envia dados a terceiros.",
    screenshots: [
      {
        src: "/docs/screens/configuracoes.png",
        alt: "Configurações com aparência, dia do ciclo, meta e exportação de dados.",
        width: 1440,
        height: 900,
      },
    ],
  },
  {
    id: "ajuda",
    title: "Ajuda",
    route: "/ajuda",
    purpose:
      "Reunir este manual de uso e o glossário de conceitos para consulta dentro do app.",
    access:
      "No celular, abra Mais e escolha Ajuda; no desktop, use Ajuda no menu lateral. Qualquer link Saiba mais de um card abre uma âncora do glossário.",
    steps: [
      "Use o índice do manual para ir direto à tela que você quer consultar.",
      "Leia a seção e use Voltar ao índice para retomar a navegação.",
      "Consulte um termo no índice do glossário.",
      "Use Link direto para este termo para copiar ou compartilhar a âncora (/ajuda#termo).",
    ],
    fields: [
      {
        label: "Índice do manual",
        description: "Links para as 11 telas e para o glossário.",
      },
      {
        label: "Índice do glossário",
        description: "Links para os 10 termos com âncoras estáveis.",
      },
    ],
    actions: [
      {
        label: "Links do índice e das seções",
        description: "Levam à âncora tela-<id> ou ao glossário.",
      },
      {
        label: "Voltar ao índice",
        description: "Retorna ao índice do manual a partir de qualquer seção.",
      },
      {
        label: "Link direto para este termo",
        description: "Aponta para /ajuda#<termo>, compartilhável.",
      },
    ],
    emptyStates: [
      "Não se aplica: o conteúdo é estático e sempre renderiza as 11 seções e o glossário.",
    ],
    errorStates: [
      "Sem sessão, a rota redireciona para /login.",
      "Se uma imagem de print faltar, o teste unitário do manual falha.",
    ],
    tip: "Use a busca do navegador (Ctrl/Cmd+F) para localizar um termo; as âncoras são compartilháveis.",
    screenshots: [
      {
        src: "/docs/screens/ajuda.png",
        alt: "Manual de ajuda com índice de telas e primeiras seções.",
        width: 1440,
        height: 900,
      },
      {
        src: "/docs/screens/ajuda-mobile.png",
        alt: "Manual de ajuda no celular com índice responsivo.",
        width: 390,
        height: 844,
      },
    ],
  },
  {
    id: "offline",
    title: "Offline",
    route: "/offline",
    purpose:
      "Orientar a família quando o PWA não consegue conectar à internet.",
    access:
      "O service worker abre esta tela automaticamente quando a rede falha; também é possível abrir /offline diretamente (rota pública).",
    steps: [
      "Leia o aviso de que não foi possível conectar.",
      "Verifique a internet e o Wi-Fi do aparelho.",
      "Toque em Tentar novamente.",
      "Aguarde Verificando conexão… e o retorno para o dashboard em /.",
    ],
    fields: [
      {
        label: "Status da conexão",
        description:
          "Mensagem Verificando conexão… durante a checagem e Sem conexão. Verifique o Wi-Fi. em falha.",
      },
    ],
    actions: [
      {
        label: "Tentar novamente",
        description:
          "Tenta acessar a rede e, se conseguir, volta para /; durante a checagem fica desabilitado.",
      },
    ],
    emptyStates: [
      "Não se aplica como tela de dados: a ausência de conteúdo é a própria falta de conexão.",
    ],
    errorStates: [
      "Sem conexão. Verifique o Wi-Fi. quando a nova tentativa também falha.",
    ],
    tip: "A tela é um fallback do PWA; os dados voltam quando a conexão retorna.",
    screenshots: [
      {
        src: "/docs/screens/offline.png",
        alt: "Tela de offline do FinFam com botão Tentar novamente.",
        width: 1440,
        height: 900,
      },
    ],
  },
];

/** Âncora estável de uma seção do manual: `tela-<id>`. */
export function helpSectionAnchor(id: HelpSectionId): string {
  return `${HELP_SECTION_PREFIX}${id}`;
}

/** Localiza uma seção pelo identificador; lança se não existir. */
export function getHelpSection(id: HelpSectionId): HelpSection {
  const section = HELP_SECTIONS.find((entry) => entry.id === id);
  if (!section) {
    throw new Error(`Seção do manual não encontrada: ${id}`);
  }
  return section;
}
