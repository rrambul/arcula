export type ChangelogChangeType = "added" | "improved" | "fixed";

export interface ChangelogItem {
  type: ChangelogChangeType;
  en: string;
  pt: string;
}

export interface ChangelogEntry {
  version: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  items: ChangelogItem[];
}

/** What a release contains, which is what decides how the version moves. */
export type ReleaseKind = "feature" | "fix";

/** A release is a feature release unless every item in it is a fix. */
export function releaseKind(items: ChangelogItem[]): ReleaseKind {
  return items.some((i) => i.type !== "fixed") ? "feature" : "fix";
}

/**
 * The next version for a release, given what's in it. Anything users gain
 * (added/improved) is a minor bump and resets the patch; a release that only
 * fixes things is a patch bump. Either way the counter restarts at beta.1 —
 * the number carries the meaning, not the counter.
 *
 * Run this rather than eyeballing the last entry. Reading the previous line and
 * adding one is how 0.2.52 stayed frozen for 21 straight releases while the
 * beta counter ran off on its own.
 */
export function nextVersion(current: string, kind: ReleaseKind): string {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(current);
  if (!m) throw new Error(`Unparseable version: ${current}`);
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return kind === "feature"
    ? `${major}.${minor + 1}.0-beta.1`
    : `${major}.${minor}.${patch + 1}-beta.1`;
}

/**
 * In-app changelog, newest first. Whenever you ship user-facing changes, prepend
 * an entry here and set apps/web/package.json to `nextVersion()` of the entry
 * above it — the two are checked against each other in changelog-version.test.ts.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.8.5-beta.1",
    date: "2026-12-30",
    items: [
      {
        type: "fixed",
        en: 'With a local AI model, the AI review fills all four cards again, in your language. Before, only "What happened" showed text. A card with nothing to say now tells you so.',
        pt: 'Com um modelo de IA local, a análise de IA preenche os quatro cartões de novo, no seu idioma. Antes, só "O que aconteceu" mostrava texto. Um cartão sem nada a dizer agora avisa isso.',
      },
    ],
  },
  {
    version: "0.8.4-beta.1",
    date: "2026-12-30",
    items: [
      {
        type: "fixed",
        en: "In the app installed on an iPhone home screen, the assistant's message box no longer hides behind the bottom menu. The app now fits the screen exactly.",
        pt: "No app instalado na tela de início do iPhone, a caixa de mensagem do assistente não fica mais escondida atrás do menu de baixo. O app agora cabe exatamente na tela.",
      },
    ],
  },
  {
    version: "0.8.3-beta.1",
    date: "2026-12-30",
    items: [
      {
        type: "fixed",
        en: "Clicking the bell opens the notifications panel again. The bottom of the sidebar was cutting the panel off, so nothing appeared.",
        pt: "Clicar no sino volta a abrir o painel de notificações. A parte de baixo da barra lateral cortava o painel, e nada aparecia.",
      },
      {
        type: "fixed",
        en: "The upcoming bills alert now counts bills due today, and at the end of a month it also counts the bills due early next month.",
        pt: "O alerta de contas a vencer agora conta as contas que vencem hoje e, no fim do mês, também as que vencem no começo do mês seguinte.",
      },
    ],
  },
  {
    version: "0.8.2-beta.1",
    date: "2026-12-29",
    items: [
      {
        type: "fixed",
        en: "The message that shows how to install Arcula on your phone now also appears in Chrome, Edge and Firefox on iPhone and iPad, and in Firefox on Android.",
        pt: "A mensagem que mostra como instalar o Arcula no celular agora também aparece no Chrome, no Edge e no Firefox do iPhone e do iPad, e no Firefox do Android.",
      },
    ],
  },
  {
    version: "0.8.1-beta.1",
    date: "2026-12-29",
    items: [
      {
        type: "fixed",
        en: "Restoring a backup works again when categories belong to a budget or transactions are linked to an investment. Before, the restore stopped with an error and loaded nothing. The backups themselves were complete, so older ones restore too.",
        pt: "Restaurar um backup volta a funcionar quando há categorias dentro de um orçamento ou transações ligadas a um investimento. Antes, a restauração parava com um erro e não carregava nada. Os backups em si estavam completos, então os antigos também podem ser restaurados.",
      },
    ],
  },
  {
    version: "0.8.0-beta.1",
    date: "2026-12-29",
    items: [
      {
        type: "added",
        en: "Settings has a new Appearance section. Choose the light or dark theme, or follow your system, and pick one of three color palettes for income, expenses and investments: Arcula, Vivid or High distinction, which is easier to tell apart with color blindness.",
        pt: "As Configurações têm uma nova seção, Aparência. Escolha o tema claro ou escuro, ou siga o do sistema, e uma de três paletas de cores para receitas, despesas e investimentos: Arcula, Vibrante ou Alta distinção, mais fácil de diferenciar para quem tem daltonismo.",
      },
    ],
  },
  {
    version: "0.7.0-beta.1",
    date: "2026-12-29",
    items: [
      {
        type: "improved",
        en: "The dashboard's charts now share one set of colors: in every card, a bar's color says whether the money is income, spending or investment. In Budgets and Future income committed, only the part over the limit turns red.",
        pt: "Os gráficos do painel agora usam as mesmas cores: em todos os cartões, a cor da barra diz se o dinheiro é receita, gasto ou investimento. Em Orçamentos e Renda futura comprometida, só a parte acima do limite fica vermelha.",
      },
    ],
  },
  {
    version: "0.6.0-beta.1",
    date: "2026-12-29",
    items: [
      {
        type: "improved",
        en: "The help on every page is about half as long: one line on what the page is for, a few short steps, and only the tips and questions that matter most.",
        pt: "A ajuda de cada página ficou com cerca de metade do tamanho: uma linha sobre para que serve a página, poucos passos curtos e só as dicas e perguntas mais importantes.",
      },
    ],
  },
  {
    version: "0.5.3-beta.1",
    date: "2026-12-28",
    items: [
      {
        type: "fixed",
        en: "The close button in dialogs and sheets is easier to tap: its touch area is now at least 24 pixels (44 on touch screens), with the icon in the same place.",
        pt: "O botão de fechar em diálogos e janelas ficou mais fácil de tocar: a área de toque agora tem pelo menos 24 pixels (44 em telas de toque), com o ícone no mesmo lugar.",
      },
    ],
  },
  {
    version: "0.5.2-beta.1",
    date: "2026-12-28",
    items: [
      {
        type: "fixed",
        en: "Keyboard focus in the sidebar and the phone bottom navigation now shows the same ring as buttons, instead of the browser's default outline. It only appears when tabbing, not on mouse click.",
        pt: "O foco do teclado na barra lateral e na navegação inferior do celular agora mostra o mesmo anel dos botões, em vez do contorno padrão do navegador. Ele só aparece ao navegar com Tab, não ao clicar com o mouse.",
      },
    ],
  },
  {
    version: "0.5.1-beta.1",
    date: "2026-12-28",
    items: [
      {
        type: "fixed",
        en: "Negative percentages on the investments page now use the same minus sign as the amounts next to them.",
        pt: "As porcentagens negativas na página de investimentos agora usam o mesmo sinal de menos que os valores ao lado.",
      },
    ],
  },
  {
    version: "0.5.0-beta.1",
    date: "2026-12-26",
    items: [
      {
        type: "improved",
        en: "Budget progress bars now use the same positive, warning and negative colours as the figures beside them, including in dark mode.",
        pt: "As barras de progresso dos orçamentos agora usam as mesmas cores positivas, de alerta e negativas dos números ao lado delas, inclusive no modo escuro.",
      },
    ],
  },
  {
    version: "0.4.1-beta.1",
    date: "2026-12-23",
    items: [
      {
        type: "fixed",
        en: "A slow or overloaded server no longer signs you out. When renewing your session fails because the server is busy, the app tries again a few seconds later and keeps you signed in.",
        pt: "Um servidor lento ou sobrecarregado não desconecta mais você. Quando a renovação da sessão falha porque o servidor está ocupado, o app tenta de novo alguns segundos depois e mantém você conectado.",
      },
      {
        type: "fixed",
        en: "Signing a device out, changing your password or disabling an account now ends that session at once, even when the device was renewing its session at that moment.",
        pt: "Desconectar um dispositivo, trocar a senha ou desativar uma conta agora encerra essa sessão na hora, mesmo quando o dispositivo estava renovando a sessão naquele momento.",
      },
    ],
  },
  {
    version: "0.4.0-beta.1",
    date: "2026-12-23",
    items: [
      {
        type: "added",
        en: 'A new server setting, MARKET_RATES=off, stops the CDI and IPCA lookups at the Banco Central, the one request Arcula makes outside your server by default. The investments page and the dashboard say when a CDI figure is not today\'s rate (the built-in one, or the last one fetched while the Banco Central is unreachable), and the "% of CDI" says which CDI it compares with.',
        pt: 'Uma nova configuração do servidor, MARKET_RATES=off, desliga as consultas de CDI e IPCA no Banco Central, a única requisição que o Arcula faz para fora do seu servidor por padrão. A página de investimentos e o painel avisam quando um número do CDI não usa a taxa de hoje (a embutida, ou a última obtida enquanto o Banco Central está fora do ar), e o "% do CDI" diz com qual CDI compara.',
      },
      {
        type: "improved",
        en: "The Docker images turn off the Prisma and Next.js telemetry, so the database migration at each start and the web app send no usage data or update checks anywhere.",
        pt: "As imagens Docker desligam a telemetria do Prisma e do Next.js, então a migração do banco a cada início e o app web não enviam dados de uso nem verificações de atualização para lugar nenhum.",
      },
    ],
  },
  {
    version: "0.3.1-beta.1",
    date: "2026-12-23",
    items: [
      {
        type: "fixed",
        en: "The AI assistant no longer gives up after 30 seconds. A local model on a small server can take a few minutes to answer, and the answer now arrives.",
        pt: "O assistente de IA não desiste mais depois de 30 segundos. Um modelo local num servidor pequeno pode levar alguns minutos para responder, e agora a resposta chega.",
      },
    ],
  },
  {
    version: "0.3.0-beta.1",
    date: "2026-12-22",
    items: [
      {
        type: "improved",
        en: "Quick add now asks only for the amount, title, category and date. The rest is under “More details”, and on a phone the Create button stays in view.",
        pt: "O lançamento rápido agora pede só valor, título, categoria e data. O resto fica em “Mais detalhes”, e no celular o botão Criar fica sempre à vista.",
      },
      {
        type: "improved",
        en: "A new transaction dated today or earlier starts as paid or received, and one in the future as planned. Overdue is no longer a status you pick: it comes from the date.",
        pt: "Um lançamento com data de hoje ou anterior já começa como pago ou recebido, e um futuro como planejado. Atrasado não é mais um status que você escolhe: ele vem da data.",
      },
      {
        type: "improved",
        en: "Months with no income planned no longer show as alarms. The dashboard and the projection ask you to add your income instead, and the budgets no longer show a second “left to spend” figure.",
        pt: "Meses sem receita planejada não aparecem mais como alerta. O painel e a projeção pedem que você cadastre a receita, e os orçamentos não mostram mais um segundo valor de “ainda pode gastar”.",
      },
      {
        type: "improved",
        en: "The projection agrees with the dashboard, earns no CDI yield while the balance is below zero, and Tesouro Direto positions project their yield.",
        pt: "A projeção bate com o painel, não rende CDI enquanto o saldo está negativo, e posições no Tesouro Direto projetam o rendimento.",
      },
      {
        type: "improved",
        en: "Charts and amounts follow the Arcula colours: green only for income and gains, a real minus sign for negative amounts, and chart axes in your language.",
        pt: "Gráficos e valores seguem as cores do Arcula: verde só para receitas e ganhos, sinal de menos de verdade nos valores negativos e eixos dos gráficos no seu idioma.",
      },
      {
        type: "improved",
        en: "Each page has its own tab title, the sidebar fits on one screen, feature tours start only when you ask, and Delete moved into each row’s “⋯” menu.",
        pt: "Cada página tem seu próprio título na aba, a barra lateral cabe em uma tela, os tours só começam quando você pede, e Excluir foi para o menu “⋯” de cada linha.",
      },
      {
        type: "added",
        en: "Settings › Signed-in devices can sign out every other device at once.",
        pt: "Em Configurações › Dispositivos conectados, dá para sair de todos os outros dispositivos de uma vez.",
      },
      {
        type: "fixed",
        en: "Categories the app created show in your language, ⌘K opens one search window instead of two, and phone pages no longer start with an empty band.",
        pt: "As categorias criadas pelo app aparecem no seu idioma, ⌘K abre uma janela de busca em vez de duas, e as páginas no celular não começam mais com uma faixa vazia.",
      },
    ],
  },
  {
    version: "0.2.1-beta.1",
    date: "2026-12-22",
    items: [
      {
        type: "fixed",
        en: "Importing a CSV whose amounts use a dot for cents (like 23.90, as Nubank exports) no longer reads them 100 times too big.",
        pt: "Importar um CSV com centavos separados por ponto (como 23.90, no formato do Nubank) não lê mais os valores 100 vezes maiores.",
      },
    ],
  },
  {
    version: "0.2.0-beta.1",
    date: "2026-12-21",
    items: [
      {
        type: "improved",
        en: "Arcula has its own look: a little chest with its lock on the lid, in ink and ultramarine, with the Manrope typeface throughout. The app icon, favicon, sign-in screen, monthly PDF and assistant all use it, in light and dark.",
        pt: "O Arcula ganhou visual próprio: um pequeno baú com a fechadura na tampa, em tinta e azul-ultramar, com a fonte Manrope em tudo. O ícone do app, o favicon, a tela de entrada, o PDF mensal e o assistente usam o novo visual, no claro e no escuro.",
      },
      {
        type: "improved",
        en: "The assistant is now the chest itself; its lid lifts while it thinks.",
        pt: "O assistente agora é o próprio baú; a tampa se levanta enquanto ele pensa.",
      },
    ],
  },
  {
    version: "0.1.1-beta.1",
    date: "2026-12-21",
    items: [
      {
        type: "fixed",
        en: "The returns table no longer shows +0% for a position with nothing invested in it.",
        pt: "A tabela de rentabilidade não mostra mais +0% para uma posição sem nada investido.",
      },
      {
        type: "fixed",
        en: "With a local AI model, the assistant no longer says you spent nothing when it guessed a category name that does not exist. It now looks up your real categories and asks again.",
        pt: "Com um modelo de IA local, o assistente não diz mais que você não gastou nada quando chuta um nome de categoria que não existe. Agora ele consulta suas categorias reais e pergunta de novo.",
      },
    ],
  },
  {
    version: "0.1.0-beta.1",
    date: "2026-12-20",
    items: [
      {
        type: "added",
        en: "First release of Arcula, a personal finance app you run on your own server. Nothing leaves it unless you turn it on: no analytics, no outside sign-in, and AI, email and off-site backups are off by default.",
        pt: "Primeira versão do Arcula, um app de finanças pessoais que você roda no seu próprio servidor. Nada sai dele sem você ligar: sem analytics, sem login de terceiros, e IA, email e backup externo vêm desligados.",
      },
      {
        type: "added",
        en: "Accounts for the whole household: the first visit creates the admin, who invites everyone else with one-time links from Settings > Users. Each person sees only their own data, and Settings lists your signed-in devices so you can sign one out.",
        pt: "Contas para a casa toda: a primeira visita cria o administrador, que convida as outras pessoas com links de uso único em Configurações > Usuários. Cada pessoa vê só os próprios dados, e as Configurações mostram os dispositivos conectados para você desconectar um deles.",
      },
      {
        type: "added",
        en: "AI that can stay on your network: point Arcula at Ollama or another local server, and Settings > AI shows where your data goes. The app tells you once before you first use it.",
        pt: "IA que pode ficar na sua rede: aponte o Arcula para o Ollama ou outro servidor local, e Configurações > IA mostra para onde vão seus dados. O app avisa uma vez antes do primeiro uso.",
      },
      {
        type: "added",
        en: 'Install it on your phone from the browser. The last data stays readable without a connection, Android offers an "Add transaction" shortcut on the icon, and after a server upgrade the app offers to reload into the new version.',
        pt: 'Instale no celular pelo navegador. Os últimos dados continuam legíveis sem conexão, o Android oferece um atalho "Adicionar transação" no ícone, e depois de uma atualização do servidor o app oferece recarregar na versão nova.',
      },
    ],
  },
];
