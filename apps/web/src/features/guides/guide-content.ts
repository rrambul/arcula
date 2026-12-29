import type React from "react";
import {
  IconArrowsExchange,
  IconTrendingUp,
  IconLayoutDashboard,
  IconCreditCard,
  IconReceipt,
  IconWallet,
  IconTag,
  IconShoppingBag,
  IconListCheck,
  IconUpload,
  IconSparkles,
  IconChartArrowsVertical,
  IconChartLine,
  IconChartPie,
  IconSettings,
} from "@tabler/icons-react";

/**
 * Bilingual, translatable copy for one feature guide. Content lives here (not in
 * the i18n JSON) so a guide is authored once as data — mirroring the changelog.
 */
export interface GuideContent {
  /** Feature name, shown as the dialog title. */
  title: string;
  /** One sentence (110 characters at most): what this page is for. */
  purpose: string;
  /** One short line (about 90 characters at most) for the Learn hub's card. */
  summary: string;
  /** 3–4 one-line "how to" bullets (90 characters at most each), always rendered. */
  keyActions: string[];
  /** Up to 3 tips, 100 characters at most each. */
  tips?: string[];
  /** Up to 2 common questions; answers of 170 characters at most. */
  faqs?: { q: string; a: string }[];
  /** CTA copy for the "Try it" button. */
  tryItLabel?: string;
  /** 3 chips that deep-link into the assistant (Phase 6). */
  suggestedQuestions?: string[];
}

/**
 * One feature's guide: the non-translatable registry bits (icon/route/tryIt)
 * plus its bilingual content. Mirrors changelog-data.ts (content-as-data).
 */
export interface GuideEntry {
  /** featureKey, e.g. "transactions". */
  id: string;
  /** Sidebar-matching Tabler icon. */
  icon: React.ComponentType<{ className?: string }>;
  /** Canonical page path. */
  route: string;
  /** "Try it" target: deep-link href. */
  tryIt?: { href: string };
  /** Pre-filled assistant question (Phase 6). */
  askSeed?: string;
  /** Coachmark tour id, present only for features with a tour (Phase 4). */
  tour?: string;
  en: GuideContent;
  pt: GuideContent;
}

/**
 * The guide registry, keyed by featureKey. Every learning surface (the "?"
 * dialog, teaching empty states, the Learn hub, the AI seed) reads from this.
 */
export const GUIDES: Record<string, GuideEntry> = {
  projection: {
    id: "projection",
    icon: IconChartLine,
    route: "/projection",
    en: {
      title: "Projection",
      purpose: "See how your savings grow month by month, and whether they pass your goals' total.",
      summary: "How your savings grow month by month, and whether they clear your goals.",
      keyActions: [
        "Read the top: what you'll have at the horizon's end, and when it passes your goals' total.",
        "Pick a horizon of 6 to 24 months.",
        "Enter a starting amount for what you've already saved outside your goals.",
        "Read the savings line; the shaded band above it adds the CDI yield.",
      ],
      tips: [
        "Money in your goals already counts toward their total.",
        "Your horizon, starting amount and margin are saved on this device.",
        "Add or reschedule wishlist items and the projection updates by itself.",
      ],
      faqs: [
        {
          q: "Why doesn't it match my current balance?",
          a: "By default it starts from zero and counts only future months. Enter your savings outside your goals as the starting amount, and the curve starts there.",
        },
      ],
      suggestedQuestions: [
        "Will I hit my goals by next year?",
        "How much will I have saved in 12 months?",
        "How does my wishlist affect my savings?",
      ],
    },
    pt: {
      title: "Projeção",
      purpose:
        "Veja como suas economias crescem mês a mês e se elas passam do total das suas metas.",
      summary: "Como suas economias crescem mês a mês e se elas cobrem suas metas.",
      keyActions: [
        "Leia o topo: quanto você terá no fim do horizonte, e quando passa do total das metas.",
        "Escolha um horizonte de 6 a 24 meses.",
        "Informe um valor inicial com o que você já guardou fora dos cofrinhos.",
        "Leia a linha de economia acumulada; a faixa clara acima dela soma o rendimento do CDI.",
      ],
      tips: [
        "O dinheiro dos cofrinhos já conta no total das metas.",
        "O horizonte, o valor inicial e a margem ficam salvos neste aparelho.",
        "Adicione ou reagende itens da lista de desejos e a projeção se atualiza sozinha.",
      ],
      faqs: [
        {
          q: "Por que não bate com meu saldo atual?",
          a: "Por padrão ela começa do zero e soma só os meses futuros. Informe no valor inicial o que você tem fora dos cofrinhos, e a curva parte dali.",
        },
      ],
      suggestedQuestions: [
        "Vou atingir minhas metas até o ano que vem?",
        "Quanto vou ter guardado em 12 meses?",
        "Como minha lista de desejos afeta minhas economias?",
      ],
    },
  },
  transactions: {
    id: "transactions",
    icon: IconArrowsExchange,
    route: "/transactions",
    tryIt: { href: "/transactions?new=1" },
    en: {
      title: "Transactions",
      purpose:
        "Your monthly ledger of income and expenses, which budgets, the dashboard and your balance build on.",
      summary: "Your monthly ledger of income and expenses. Everything else builds on it.",
      keyActions: [
        "Add a transaction with the button in the top right, or the + in the bottom bar on a phone.",
        "Choose expense or income first, then pick a category and, for a card purchase, the card.",
        "Its status follows the date: paid or received up to today, planned for a later day.",
        "Under “More details”, change the status, card or tags, or make it repeat each month.",
      ],
      tips: [
        "Filter by month, type, category, status or card. Pick a card to pay its whole bill at once.",
        "“More actions” exports the month as CSV or PDF and copies it into the next month.",
        "Change “Investment” and “Goal deposit” rows from Investments or Goals. Edits here don’t reach them.",
      ],
      faqs: [
        {
          q: "What does “planned” vs “paid/received” mean?",
          a: "Planned is money you expect to move but haven’t yet. Paid (expenses) and received (income) mark it as done.",
        },
        {
          q: "What if I delete a recurring transaction?",
          a: "Deleting the whole series removes every month, paid months included. Delete one month on its own to keep the history.",
        },
      ],
      tryItLabel: "Add a transaction",
      suggestedQuestions: [
        "How much did I spend last month?",
        "What's my biggest expense category?",
        "How does this month compare to last month?",
      ],
    },
    pt: {
      title: "Transações",
      purpose:
        "Seu controle mensal de receitas e despesas, base dos orçamentos, do painel e do seu saldo.",
      summary: "Suas receitas e despesas do mês. Todo o resto do Arcula parte daqui.",
      keyActions: [
        "Adicione uma transação no canto superior direito ou, no celular, no + da barra de baixo.",
        "Escolha despesa ou receita primeiro, depois a categoria e, se for no cartão, o cartão.",
        "O status segue a data: paga ou recebida até hoje, planejada para um dia depois.",
        "Em “Mais detalhes”, mude o status, o cartão ou as tags, ou repita a transação todo mês.",
      ],
      tips: [
        "Filtre por mês, tipo, categoria, status ou cartão. Escolha um cartão para pagar a fatura inteira.",
        "Em “Mais ações” você exporta o mês em CSV ou PDF e copia o mês para o seguinte.",
        "Altere “Investimento” e “Depósito no cofrinho” em Investimentos ou Cofrinhos, não aqui.",
      ],
      faqs: [
        {
          q: "O que significa “planejada” x “paga/recebida”?",
          a: "Planejada é um valor que você espera movimentar, mas ainda não. Paga (despesas) e recebida (receitas) marcam que já aconteceu.",
        },
        {
          q: "E se eu excluir uma transação recorrente?",
          a: "Excluir a série inteira remove todos os meses, inclusive os já pagos. Exclua só um mês para manter o histórico.",
        },
      ],
      tryItLabel: "Adicionar transação",
      suggestedQuestions: [
        "Quanto gastei no mês passado?",
        "Qual é minha maior categoria de gasto?",
        "Como este mês se compara ao anterior?",
      ],
    },
  },

  investments: {
    id: "investments",
    icon: IconTrendingUp,
    route: "/investments",
    en: {
      title: "Investments",
      purpose:
        "Track positions by hand: Arcula pulls no live quotes, but it works out your return.",
      summary: "Track each position by hand and see its return against CDI.",
      keyActions: [
        "Add a position with its type, institution and invested amount.",
        "Record an aporte, resgate or provento as the money moves.",
        "Press “Update value” on a card to mark it to market and unlock your return.",
        "See your return, XIRR and % of CDI per asset and for the whole portfolio.",
      ],
      tips: [
        "A new position and each aporte add an expense to the month; a resgate adds income.",
        "Deleting an investment or a movement also deletes its transaction.",
        "For money that never left your account, untick “Add to this month's transactions”.",
      ],
      faqs: [
        {
          q: "What’s the difference between planned and active?",
          a: "Active is money you have invested; it counts in your portfolio. Planned is what you intend to buy; “Confirm investment” makes it active.",
        },
        {
          q: "What is XIRR?",
          a: "Your annualized return, weighted by the timing and size of each aporte and resgate. It is a fair rate to compare with CDI.",
        },
      ],
      suggestedQuestions: [
        "How is my portfolio doing overall?",
        "Which investment has the best return?",
        "How much have I invested in total?",
      ],
    },
    pt: {
      title: "Investimentos",
      purpose:
        "Acompanhe posições à mão: o Arcula não busca cotações ao vivo, mas calcula sua rentabilidade.",
      summary: "Acompanhe cada posição à mão e veja o rendimento contra o CDI.",
      keyActions: [
        "Adicione uma posição com tipo, instituição e valor investido.",
        "Registre um aporte, resgate ou provento conforme o dinheiro se movimenta.",
        "Toque em “Atualizar valor” no card para marcar a mercado e liberar a rentabilidade.",
        "Veja rentabilidade, XIRR e % do CDI por ativo e na carteira toda.",
      ],
      tips: [
        "Uma posição nova e cada aporte lançam uma despesa no mês; um resgate lança uma receita.",
        "Apagar um investimento ou uma movimentação também apaga a transação dele.",
        "Para dinheiro que não saiu da sua conta, desmarque “Lançar nas transações do mês”.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre planejado e ativo?",
          a: "Ativo é dinheiro já investido e conta na carteira. Planejado é o que você pretende comprar; “Confirmar investimento” torna ele ativo.",
        },
        {
          q: "O que é XIRR?",
          a: "Sua rentabilidade anualizada, ponderada pelo momento e tamanho de cada aporte e resgate. É uma taxa justa para comparar com o CDI.",
        },
      ],
      suggestedQuestions: [
        "Como está minha carteira no geral?",
        "Qual investimento está rendendo mais?",
        "Quanto já investi no total?",
      ],
    },
  },

  dashboard: {
    id: "dashboard",
    icon: IconLayoutDashboard,
    route: "/",
    en: {
      title: "Dashboard",
      purpose:
        "Your month at a glance: what you can still spend, whether the plan is on track, and where money went.",
      summary: "Your month at a glance: what you can still spend and where the money went.",
      keyActions: [
        "Pick the month with the selector in the top right. Press [ and ] to step months.",
        "Start at “Still available to spend”: income after fixed costs, aporte and goal deposits.",
        "Check “How the plan is doing”: each warning links to where you fix it.",
        "Open AI Review for insights, health score, anomalies and the cash-flow forecast.",
      ],
      tips: [
        "Scheduled amounts are hatched in the category bars, apart from what is paid or received.",
        "“Show the breakdown” opens the line-by-line math behind “Still available to spend”.",
        "A new account shows a getting-started checklist until you add income, an expense and a budget.",
      ],
      faqs: [
        {
          q: "Why is my balance different from my bank?",
          a: "It is income minus expenses you recorded for the selected month, not a live bank balance. Planned items count too.",
        },
        {
          q: "Why is “Still available to spend” below my balance?",
          a: "It takes out commitments first: aporte, fixed costs, installments, goal deposits and any buffer. Card purchases count the day you make them, not when the bill is paid.",
        },
      ],
      suggestedQuestions: [
        "How am I doing financially this month?",
        "How much can I still spend this month without missing my aporte?",
        "Where is most of my money going?",
        "Am I spending more than I earn?",
      ],
    },
    pt: {
      title: "Painel",
      purpose:
        "Seu mês num relance: quanto ainda dá para gastar, se o plano está em dia e para onde foi o dinheiro.",
      summary: "Seu mês num relance: quanto ainda dá para gastar e para onde foi o dinheiro.",
      keyActions: [
        "Escolha o mês no seletor no canto superior direito. Use [ e ] para trocar de mês.",
        "Comece pelo “Ainda posso gastar”: renda menos custos fixos, aporte e depósitos em metas.",
        "Confira “Como está o plano”: cada alerta leva para onde se resolve.",
        "Abra a Análise de IA para insights, saúde financeira, anomalias e previsão de fluxo.",
      ],
      tips: [
        "Valores agendados ficam hachurados nas barras, separados do que já foi pago ou recebido.",
        "“Ver a conta” abre o cálculo linha a linha por trás do “Ainda posso gastar”.",
        "Uma conta nova mostra um checklist inicial até você lançar receita, despesa e um orçamento.",
      ],
      faqs: [
        {
          q: "Por que meu saldo é diferente do banco?",
          a: "É o total de receitas menos despesas que você registrou no mês selecionado, não o saldo ao vivo do banco. Itens planejados também contam.",
        },
        {
          q: "Por que “Ainda posso gastar” é menor que o saldo?",
          a: "Ele reserva os compromissos antes: aporte, custos fixos, parcelas, depósitos em metas e a margem. Compras no cartão contam no dia da compra, não no pagamento da fatura.",
        },
      ],
      suggestedQuestions: [
        "Como estão minhas finanças este mês?",
        "Quanto ainda posso gastar este mês sem furar meu aporte?",
        "Para onde está indo a maior parte do meu dinheiro?",
        "Estou gastando mais do que ganho?",
      ],
    },
  },

  creditCards: {
    id: "creditCards",
    icon: IconCreditCard,
    route: "/credit-cards",
    en: {
      title: "Credit cards",
      purpose:
        "Register your cards and see each one's statement, used limit and installment purchases.",
      summary: "Your cards, with each one's statement, used limit and installments.",
      keyActions: [
        "Add a card with its name, limit, closing day and due day.",
        "See the statement closing in the month you pick: total, dates and how much is paid.",
        "See how much of each card's limit is used and how much is still available.",
        "Hit “New installment purchase” under a card to record one already on that card.",
      ],
      tips: [
        "A purchase right after the closing day lands on next month's statement.",
        "The used limit counts every unpaid expense on the card, future installments included.",
        "Purchases you are only planning stay out of the used limit and the installment figures.",
      ],
      faqs: [
        {
          q: "What’s the difference between closing day and due day?",
          a: "The closing day ends the statement period; anything bought after it goes on the next bill. The due day is when you pay that closed bill.",
        },
        {
          q: "Where do the installment figures come from?",
          a: "From installment purchases on the card that are bought and not paid off. Per month adds up one installment of each; what is left is the total minus what is paid.",
        },
      ],
      suggestedQuestions: [
        "How much is on my credit card this month?",
        "Which card am I spending the most on?",
        "Which installment purchases are on each card?",
      ],
    },
    pt: {
      title: "Cartões de crédito",
      purpose:
        "Cadastre seus cartões e veja a fatura, o limite usado e as compras parceladas de cada um.",
      summary: "Seus cartões, com a fatura, o limite usado e as parcelas de cada um.",
      keyActions: [
        "Adicione um cartão com nome, limite, dia de fechamento e dia de vencimento.",
        "Veja a fatura que fecha no mês escolhido: total, datas e quanto já foi pago.",
        "Veja quanto do limite de cada cartão está usado e quanto ainda está disponível.",
        "Toque em “Nova compra parcelada” embaixo de um cartão para registrar uma já nesse cartão.",
      ],
      tips: [
        "Uma compra logo depois do fechamento cai na fatura do mês seguinte.",
        "O limite usado soma todo gasto não pago no cartão, parcelas futuras inclusive.",
        "Compras que você só está planejando ficam fora do limite usado e dos valores das parcelas.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre fechamento e vencimento?",
          a: "O fechamento encerra o período da fatura; o que for comprado depois cai na próxima. O vencimento é quando você paga a fatura fechada.",
        },
        {
          q: "De onde vêm os valores das parcelas?",
          a: "Das compras parceladas no cartão já feitas e ainda não quitadas. Por mês soma uma parcela de cada; o que falta é o total menos o que já foi pago.",
        },
      ],
      suggestedQuestions: [
        "Quanto está na fatura do meu cartão este mês?",
        "Em qual cartão estou gastando mais?",
        "Quais compras parceladas estão em cada cartão?",
      ],
    },
  },

  installments: {
    id: "installments",
    icon: IconReceipt,
    route: "/installments",
    tour: "installments",
    en: {
      title: "Installments",
      purpose:
        "Record an installment purchase (parcelado) once; Arcula creates one monthly expense per installment.",
      summary:
        "Record an installment purchase once; each month shows only that month's installment.",
      keyActions: [
        "Add a purchase with its total, number of installments and first date.",
        "Link it to a card and a goal if you want, and pick a category.",
        "Mark a purchase as not bought yet to plan it, then confirm it once you buy.",
        "Use “Manage installments” to mark paid, move to another card or delete several at once.",
      ],
      tips: [
        "Changing the number of installments or the start date rebuilds only the unpaid ones.",
        "Deleting installments lowers the purchase’s total and length to match the ones left.",
        "Switch to Timeline or Table view to see all purchases month by month or side by side.",
      ],
      faqs: [
        {
          q: "What does a planned purchase do to my numbers?",
          a: "The same as a real one: your month and budgets show what happens if you buy it. Nothing is marked paid until you confirm.",
        },
        {
          q: "How do I edit or remove an installment?",
          a: "Editing the purchase updates its title, card, goal, category and notes on every installment. To change only some, use “Manage installments”.",
        },
      ],
      suggestedQuestions: [
        "How much am I paying in installments this month?",
        "What installment purchases do I still owe?",
        "When does my biggest installment finish?",
      ],
    },
    pt: {
      title: "Parcelamentos",
      purpose:
        "Registre uma compra parcelada uma vez e o Arcula cria uma despesa por parcela, mês a mês.",
      summary: "Registre uma compra parcelada uma vez; cada mês mostra só a parcela dele.",
      keyActions: [
        "Adicione uma compra com o total, o número de parcelas e a primeira data.",
        "Vincule a um cartão e a uma meta, se quiser, e escolha uma categoria.",
        "Marque que ainda não comprou para planejar a compra, e confirme quando comprar.",
        "Em “Gerenciar parcelas”, marque como pagas, mude de cartão ou exclua várias de uma vez.",
      ],
      tips: [
        "Mudar o número de parcelas ou a data inicial refaz só as parcelas não pagas.",
        "Excluir parcelas baixa o total e a quantidade da compra para bater com as que sobraram.",
        "Alterne para Linha do tempo ou Tabela para ver as compras mês a mês ou lado a lado.",
      ],
      faqs: [
        {
          q: "O que uma compra planejada faz com os meus números?",
          a: "O mesmo que uma compra de verdade: o mês e os orçamentos mostram o que acontece se você comprar. Nada é marcado como pago até você confirmar.",
        },
        {
          q: "Como edito ou removo uma parcela?",
          a: "Editar a compra atualiza título, cartão, meta, categoria e observações em todas as parcelas. Para mudar só algumas, use “Gerenciar parcelas”.",
        },
      ],
      suggestedQuestions: [
        "Quanto estou pagando em parcelas este mês?",
        "Quais compras parceladas ainda estou devendo?",
        "Quando termina meu maior parcelamento?",
      ],
    },
  },

  funds: {
    id: "funds",
    icon: IconWallet,
    route: "/funds",
    en: {
      title: "Goals",
      purpose: "Set money aside for a purpose, like a trip or an emergency fund.",
      summary: "Set money aside for a purpose, with a target and a deadline if you want.",
      keyActions: [
        "Create a goal with a name and an opening amount (R$ 0 is fine).",
        "Add a target and a deadline to see how much to save each month.",
        "Add a contribution each time you put money in.",
        "Open a goal's spending to see the purchases paid from it.",
      ],
      tips: [
        "Each contribution adds a transaction to the month, so you never record the same money twice.",
        "A planned contribution counts in the goal only after you confirm it.",
        "Deleting a goal deletes its contributions and their transactions. Spending paid from it stays.",
      ],
      faqs: [
        {
          q: "How are goals different from budgets?",
          a: "A goal is money you grow over time toward a target. A budget is a monthly spending limit that resets each month.",
        },
        {
          q: "Why is “Available” lower than my progress?",
          a: "Progress counts what you saved: the opening amount plus confirmed contributions. Available also takes off what you spent from the goal.",
        },
      ],
      suggestedQuestions: [
        "How much have I saved across my goals?",
        "Which goal is closest to its target?",
        "How much do I need to save to hit my goal?",
      ],
    },
    pt: {
      title: "Cofrinhos",
      purpose: "Separe dinheiro com um propósito, como uma viagem ou uma reserva de emergência.",
      summary: "Separe dinheiro para um objetivo, com meta e prazo se quiser.",
      keyActions: [
        "Crie um cofrinho com nome e valor inicial (pode ser R$ 0).",
        "Defina meta e prazo para ver quanto guardar por mês.",
        "Adicione um aporte cada vez que guardar dinheiro.",
        "Abra os gastos de um cofrinho para ver as compras pagas com ele.",
      ],
      tips: [
        "Cada aporte cria uma transação no mês, então você não registra o mesmo dinheiro duas vezes.",
        "Um aporte planejado só conta no cofrinho depois que você confirmar.",
        "Excluir um cofrinho exclui os aportes e as transações deles. Gastos pagos com ele ficam.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre cofrinhos e orçamentos?",
          a: "Um cofrinho é um valor que você acumula ao longo do tempo rumo a uma meta. Um orçamento é um teto de gasto mensal que zera todo mês.",
        },
        {
          q: "Por que o “Disponível” é menor que o progresso?",
          a: "O progresso conta o que você guardou: valor inicial mais aportes confirmados. O disponível também desconta o que você gastou do cofrinho.",
        },
      ],
      suggestedQuestions: [
        "Quanto já guardei nos meus cofrinhos?",
        "Qual cofrinho está mais perto da meta?",
        "Quanto preciso guardar para atingir minha meta?",
      ],
    },
  },

  budgets: {
    id: "budgets",
    icon: IconChartPie,
    route: "/budget-groups",
    en: {
      title: "Budgets",
      purpose:
        "Set a monthly limit for a group of categories, or a target for investing and goal deposits.",
      summary: "Monthly limits for groups of categories, so you catch overspending early.",
      keyActions: [
        "Create a budget with a name and a default monthly target.",
        "Choose what it tracks: expense categories, investments or goal deposits.",
        "Pick its categories or items. Picking one that another budget holds moves it.",
        '"Edit this month" sets a target for one month only.',
      ],
      tips: [
        "Budgets show on the dashboard. A budget over its target is named under the totals.",
        '"Outside budgets" is the month\'s spending in categories no budget tracks.',
        "An investment budget can set its target as a share of your expected income.",
      ],
      faqs: [
        {
          q: "Why does a budget turn red?",
          a: "Its actual for the month passed the monthly target. You spent more than you planned for that group.",
        },
        {
          q: "Can I budget savings, not just spending?",
          a: "Yes. Set what it tracks to investments or goal deposits. The bar then shows how much you put in each month.",
        },
      ],
      suggestedQuestions: [
        "Am I within budget this month?",
        "Which budget am I about to blow?",
        "How much budget do I have left?",
      ],
    },
    pt: {
      title: "Orçamentos",
      purpose:
        "Defina um limite mensal para um grupo de categorias, ou uma meta para investimentos e cofrinhos.",
      summary: "Limites mensais por grupo de categorias, para perceber excessos cedo.",
      keyActions: [
        "Crie um orçamento com nome e meta mensal padrão.",
        "Escolha o que acompanhar: categorias de despesa, investimentos ou depósitos em cofrinhos.",
        "Escolha as categorias ou itens. Escolher um que está em outro orçamento o move para este.",
        '"Editar este mês" define uma meta só para aquele mês.',
      ],
      tips: [
        "Os orçamentos aparecem no painel. Um orçamento acima da meta aparece embaixo dos totais.",
        '"Fora dos orçamentos" é o gasto do mês em categorias que nenhum orçamento acompanha.',
        "Um orçamento de investimentos pode ter a meta como percentual da renda esperada.",
      ],
      faqs: [
        {
          q: "Por que um orçamento fica vermelho?",
          a: "O realizado do mês passou da meta mensal. Você gastou mais do que planejou para aquele grupo.",
        },
        {
          q: "Dá para orçar poupança, não só gasto?",
          a: 'Sim. Escolha investimentos ou depósitos em cofrinhos em "O que este orçamento acompanha". A barra mostra quanto você aportou no mês.',
        },
      ],
      suggestedQuestions: [
        "Estou dentro do orçamento este mês?",
        "Qual orçamento estou prestes a estourar?",
        "Quanto ainda tenho de orçamento?",
      ],
    },
  },

  wishlist: {
    id: "wishlist",
    icon: IconShoppingBag,
    route: "/purchase-wishlist",
    en: {
      title: "Wishlist",
      purpose:
        "Park the things you want to buy before you commit, then mark them bought when the time comes.",
      summary: "Park what you want to buy, set a priority and a date, and decide calmly.",
      keyActions: [
        "Add an item with its price and a planned date.",
        "Sort it as short-term or long-term, and reorder each list.",
        "Press “Bought it” after you buy. It stays in the month you bought it, marked as bought.",
        "Schedule, move, edit or delete an item from its “More actions” menu.",
      ],
      tips: [
        "The fit badge shows if an item still fits in what that month has free to spend.",
        "Fit follows list order: items above are charged first. Reorder to pick what fits.",
        "Link an item to a goal to save toward it.",
      ],
      faqs: [
        {
          q: "Does a wishlist item spend money?",
          a: "No, it is only an intention. When you buy it, record the expense as a transaction so it counts in budgets and balance.",
        },
        {
          q: "How does the fit badge decide?",
          a: "It takes income minus fixed costs, your monthly aporte, goal deposits and what you already spent. Months with no expected income show no verdict.",
        },
      ],
      suggestedQuestions: [
        "What's on my wishlist right now?",
        "Can I afford my top wishlist item this month?",
        "How much would my whole wishlist cost?",
      ],
    },
    pt: {
      title: "Lista de desejos",
      purpose:
        "Guarde o que você quer comprar antes de se comprometer e marque como comprado na hora certa.",
      summary: "Guarde o que quer comprar, defina prioridade e data e decida com calma.",
      keyActions: [
        "Adicione um item com preço e uma data planejada.",
        "Classifique como curto ou longo prazo e reordene cada lista.",
        "Toque em “Comprei” após a compra. O item fica no mês da compra, marcado como comprado.",
        "Agende, mova, edite ou exclua um item pelo menu “Mais ações”.",
      ],
      tips: [
        "O selo mostra se o item ainda cabe no que aquele mês tem livre para gastar.",
        "O cálculo segue a ordem da lista: os de cima contam primeiro. Reordene para escolher o que cabe.",
        "Vincule um item a uma meta para poupar para ele.",
      ],
      faqs: [
        {
          q: "Um item da lista gasta dinheiro?",
          a: "Não, ele é só uma intenção. Ao comprar, registre a despesa como transação para que entre nos orçamentos e no saldo.",
        },
        {
          q: "Como o selo calcula se cabe?",
          a: "Ele usa a renda menos custos fixos, aporte mínimo, depósitos em metas e o que você já gastou. Meses sem renda registrada não mostram veredito.",
        },
      ],
      suggestedQuestions: [
        "O que está na minha lista de desejos agora?",
        "Consigo comprar o item principal da lista este mês?",
        "Quanto custaria toda a minha lista de desejos?",
      ],
    },
  },

  purchaseLists: {
    id: "purchaseLists",
    icon: IconListCheck,
    route: "/purchase-lists",
    en: {
      title: "Purchase lists",
      purpose:
        "Keep things you'll buy together in one list, and plan it into a month of your wishlist as one entry.",
      summary: "Things you'll buy together in one list, planned into a month as one entry.",
      keyActions: [
        "Create a list and add items with a unit price and a quantity.",
        "Tick items as you buy them, or use “Mark all as bought”.",
        "Use “Add to month” to put the list in your wishlist once it has priced items.",
        "Move its entry between months in the wishlist, like any other item.",
      ],
      tips: [
        "Type a name and press Enter to add an item fast.",
        "Delete the list's wishlist entry to take the list out of that month. The list and items stay.",
        "From the wishlist, “Add purchase list” plans any list not in a month yet.",
      ],
      faqs: [
        {
          q: "Why can't I change the price of a list's entry?",
          a: "The entry stands for the whole list, so its price is always the list's total. Edit the items and it updates by itself.",
        },
        {
          q: "Can a list be in more than one month?",
          a: "No. A list has one wishlist entry, in one month. To split a purchase across months, make two lists.",
        },
      ],
      suggestedQuestions: [
        "How much is left to buy on my purchase lists?",
        "Which month has my purchase lists planned in it?",
        "Can I afford my party list next month?",
      ],
    },
    pt: {
      title: "Listas de compras",
      purpose:
        "Junte numa lista o que vai comprar de uma vez e planeje-a num mês da lista de desejos, como uma entrada.",
      summary: "O que você vai comprar junto numa lista, planejada num mês como um item.",
      keyActions: [
        "Crie uma lista e adicione itens com preço unitário e quantidade.",
        "Marque os itens conforme compra, ou use “Marcar todos como comprados”.",
        "Use “Planejar num mês” para pôr a lista na lista de desejos quando tiver itens com preço.",
        "Mude a entrada de mês na lista de desejos, como qualquer outro item.",
      ],
      tips: [
        "Digite o nome e aperte Enter para adicionar um item rápido.",
        "Exclua a entrada na lista de desejos para tirar a lista do mês. A lista e os itens continuam.",
        "Na lista de desejos, “Adicionar lista de compras” planeja qualquer lista ainda sem mês.",
      ],
      faqs: [
        {
          q: "Por que não consigo mudar o preço da entrada de uma lista?",
          a: "A entrada representa a lista inteira, então o preço é sempre o total da lista. Edite os itens e ela se atualiza sozinha.",
        },
        {
          q: "Uma lista pode estar em mais de um mês?",
          a: "Não. Uma lista tem uma entrada na lista de desejos, num mês só. Para dividir uma compra entre meses, crie duas listas.",
        },
      ],
      suggestedQuestions: [
        "Quanto falta comprar nas minhas listas de compras?",
        "Em que mês estão planejadas as minhas listas de compras?",
        "Consigo pagar a lista da festa no mês que vem?",
      ],
    },
  },

  categories: {
    id: "categories",
    icon: IconTag,
    route: "/categories",
    en: {
      title: "Categories",
      purpose:
        "Labels that organize every transaction, chart and budget, starting from a Brazilian set you can edit.",
      summary: "The labels every transaction, chart and budget is organized by.",
      keyActions: [
        "Create a category and choose its type: expense or income.",
        "Give it an emoji and a color so it stands out in charts.",
        "Rename or edit a category at any time.",
        "Deleting one in use asks which category of the same type gets its transactions.",
      ],
      tips: [
        "Fewer, broader categories are easier to read on the dashboard.",
        "Each expense category shows the budget it feeds.",
        'Categories marked "Automatic" hold investment and goal entries. You can change only icon and color.',
      ],
      faqs: [
        {
          q: "What is the difference between expense and income?",
          a: "Expense is money going out; income is money coming in. The type sets which transactions and charts can use the category.",
        },
      ],
      suggestedQuestions: [
        "Which category do I spend the most on?",
        "How much did I spend on food this month?",
        "How has my spending by category changed?",
      ],
    },
    pt: {
      title: "Categorias",
      purpose:
        "Rótulos que organizam cada transação, gráfico e orçamento, a partir de um conjunto brasileiro editável.",
      summary: "Os rótulos que organizam cada transação, gráfico e orçamento.",
      keyActions: [
        "Crie uma categoria e escolha o tipo: despesa ou receita.",
        "Dê um emoji e uma cor para ela se destacar nos gráficos.",
        "Renomeie ou edite uma categoria quando quiser.",
        "Excluir uma em uso pede outra categoria do mesmo tipo para receber as transações.",
      ],
      tips: [
        "Poucas categorias, mais amplas, são mais fáceis de ler no painel.",
        "Cada categoria de despesa mostra o orçamento que ela alimenta.",
        'As marcadas como "Automática" têm lançamentos de investimentos e cofrinhos. Só ícone e cor mudam.',
      ],
      faqs: [
        {
          q: "Qual a diferença entre despesa e receita?",
          a: "Despesa é dinheiro que sai; receita é dinheiro que entra. O tipo define em quais transações e gráficos a categoria pode aparecer.",
        },
      ],
      suggestedQuestions: [
        "Em qual categoria eu mais gasto?",
        "Quanto gastei com alimentação este mês?",
        "Como meu gasto por categoria mudou?",
      ],
    },
  },

  import: {
    id: "import",
    icon: IconUpload,
    route: "/import",
    tour: "import",
    en: {
      title: "Import",
      purpose:
        "Turn a CSV from your bank or card into transactions, and review every row before saving.",
      summary: "Turn a bank or card CSV into transactions, reviewing every row first.",
      keyActions: [
        "Drag a CSV onto the page or click to choose one. You can also pick a card.",
        "Click Analyze file. The AI reads each line and suggests a category.",
        "Set expense or income and a category for each row.",
        "Include or leave out rows, check the totals at the bottom, then import.",
      ],
      tips: [
        "Likely duplicates are unchecked by default. Review them before you import.",
        "You can expand a detected installment row into its installments during review.",
        "Pick a category for one row, then apply it to every row with the same name.",
      ],
      faqs: [
        {
          q: "Which file works?",
          a: "A .csv of up to 2 MB with a date, description and amount per purchase. Exports from Nubank, Itaú, Inter and similar banks and cards work.",
        },
      ],
      suggestedQuestions: [
        "What does my bank CSV need to look like?",
        "Why are some rows marked as duplicates?",
        "How do I import an installment purchase?",
      ],
    },
    pt: {
      title: "Importar",
      purpose:
        "Transforme o CSV do banco ou do cartão em transações e revise cada linha antes de salvar.",
      summary: "Transforme o CSV do banco ou do cartão em transações, revisando cada linha.",
      keyActions: [
        "Arraste um CSV para a página ou clique para escolher. Você também pode escolher um cartão.",
        "Clique em Analisar arquivo. A IA lê cada linha e sugere uma categoria.",
        "Defina despesa ou receita e uma categoria em cada linha.",
        "Inclua ou deixe de fora linhas, confira os totais no rodapé e importe.",
      ],
      tips: [
        "Prováveis duplicatas vêm desmarcadas por padrão. Confira antes de importar.",
        "Uma linha de parcelamento detectada pode ser expandida em suas parcelas na revisão.",
        "Escolha a categoria de uma linha e aplique-a a todas as linhas com o mesmo nome.",
      ],
      faqs: [
        {
          q: "Que arquivo funciona?",
          a: "Um .csv de até 2 MB com data, descrição e valor de cada compra. Os CSVs exportados por Nubank, Itaú, Inter e bancos e cartões parecidos funcionam.",
        },
      ],
      suggestedQuestions: [
        "Como deve ser o CSV do meu banco?",
        "Por que algumas linhas estão marcadas como duplicatas?",
        "Como importo uma compra parcelada?",
      ],
    },
  },

  assistant: {
    id: "assistant",
    icon: IconSparkles,
    route: "/chat",
    en: {
      title: "Assistant",
      purpose:
        "An AI chat that reads your Arcula data and answers questions about your money in plain language.",
      summary: "An AI chat that reads your own data and answers in plain language.",
      keyActions: [
        "Ask a question about your finances, or tap a suggested question.",
        "Ask follow-ups. It keeps the context of the conversation.",
        "Reopen a past conversation from the history list, or start a new one.",
        "Ask it to add, change or delete something. It proposes the change for you to approve.",
      ],
      tips: [
        "Name a month or category to get a sharper answer.",
        "Tell it a goal or limit to remember. Open Memory to review or delete what it keeps.",
        "Read the whole card before you approve. It shows every field it will write.",
      ],
      faqs: [
        {
          q: "Can it change my data?",
          a: "It never writes on its own. Nothing is saved until you press Confirm, and proposals expire after 30 minutes.",
        },
        {
          q: "Does it see my data?",
          a: "Yes, but only yours: it reads your transactions, budgets and goals. It cannot see live bank balances or anything not recorded in Arcula.",
        },
      ],
      suggestedQuestions: [
        "What can you help me with?",
        "Summarize my spending this month.",
        "How much did I spend on food this month?",
      ],
    },
    pt: {
      title: "Assistente",
      purpose:
        "Um chat de IA que lê seus dados do Arcula e responde sobre seu dinheiro em linguagem simples.",
      summary: "Um chat de IA que lê seus dados e responde em linguagem simples.",
      keyActions: [
        "Faça uma pergunta sobre suas finanças ou toque numa pergunta sugerida.",
        "Continue a conversa. Ele mantém o contexto.",
        "Reabra uma conversa antiga pelo histórico ou comece uma nova.",
        "Peça para adicionar, alterar ou excluir algo. Ele propõe a ação para você aprovar.",
      ],
      tips: [
        "Cite um mês ou categoria para ter uma resposta mais precisa.",
        "Conte um objetivo ou limite para ele lembrar. Na Memória, revise ou apague o que ele guarda.",
        "Leia o cartão inteiro antes de aprovar. Ele mostra cada campo que será gravado.",
      ],
      faqs: [
        {
          q: "Ele pode alterar meus dados?",
          a: "Ele nunca grava sozinho. Nada é salvo até você tocar em Confirmar, e as propostas expiram em 30 minutos.",
        },
        {
          q: "Ele vê meus dados?",
          a: "Sim, mas só os seus: ele lê suas transações, orçamentos e metas. Ele não vê saldos bancários ao vivo nem nada que não esteja no Arcula.",
        },
      ],
      suggestedQuestions: [
        "Com o que você pode me ajudar?",
        "Resuma meus gastos deste mês.",
        "Quanto gastei com alimentação este mês?",
      ],
    },
  },

  review: {
    id: "review",
    icon: IconChartArrowsVertical,
    route: "/review",
    en: {
      title: "AI Review",
      purpose:
        "Every AI read of your money: tips, health score, alerts, forecast and a 6-month review.",
      summary: "Every AI read of your money: tips, health score, alerts and a 6-month review.",
      keyActions: [
        "Pick a month. The AI looks at it and the 5 months before it.",
        "Press the top button to generate everything at once, or a card's button for just that one.",
        "Under “Last 6 months”, press “Generate review” for the long-range analysis.",
        "Generate again after you record new transactions.",
      ],
      tips: [
        "Once some cards exist, the top button generates only what is missing.",
        "“Refresh all” builds every card again.",
        "More months of data give sharper trends and estimates.",
      ],
      faqs: [
        {
          q: "Where do the numbers come from?",
          a: "Only from what you record in Arcula. The AI writes the review around numbers computed from your data.",
        },
        {
          q: "Is this financial advice?",
          a: "No. It is an informational review of your spending, and it never recommends financial products or investments.",
        },
      ],
      suggestedQuestions: [
        "What should I optimize in my spending?",
        "Which categories grew the most recently?",
        "How much of my spending is locked into installments?",
      ],
    },
    pt: {
      title: "Análise de IA",
      purpose:
        "Toda leitura da IA sobre seu dinheiro: dicas, nota de saúde, alertas, previsão e os últimos 6 meses.",
      summary: "Toda leitura da IA sobre seu dinheiro: dicas, nota, alertas e os últimos 6 meses.",
      keyActions: [
        "Escolha o mês. A IA olha para ele e os 5 meses anteriores.",
        "Toque no botão do topo para gerar tudo de uma vez, ou no de um cartão para gerar só ele.",
        "Em “Últimos 6 meses”, toque em “Gerar análise” para a análise de longo prazo.",
        "Gere de novo depois de registrar novas transações.",
      ],
      tips: [
        "Quando já houver cartões gerados, o botão do topo gera só o que falta.",
        "“Atualizar tudo” gera todos os cartões de novo.",
        "Mais meses de dados deixam as tendências e estimativas mais precisas.",
      ],
      faqs: [
        {
          q: "De onde vêm os números?",
          a: "Só do que você registra no Arcula. A IA escreve a análise em cima de números calculados dos seus dados.",
        },
        {
          q: "Isso é aconselhamento financeiro?",
          a: "Não. É uma análise informativa dos seus gastos, e nunca recomenda produtos financeiros ou investimentos.",
        },
      ],
      suggestedQuestions: [
        "O que devo otimizar nos meus gastos?",
        "Quais categorias mais cresceram recentemente?",
        "Quanto do meu gasto está comprometido com parcelas?",
      ],
    },
  },

  settings: {
    id: "settings",
    icon: IconSettings,
    route: "/settings",
    en: {
      title: "Settings",
      purpose:
        "Manage your profile and data: name, currency, Google Drive sync, export and account deletion.",
      summary: "Your profile and your data: name, currency, Drive sync, export and deletion.",
      keyActions: [
        "Set your display name, and pick a theme and a color palette in Appearance.",
        "Pick a currency (BRL, USD, EUR or GBP). It changes only the display; nothing is converted.",
        "Connect Google Drive for one spreadsheet per month, synced automatically or with Sync now.",
        "Export all your data as a JSON file.",
      ],
      tips: [
        "Export your data before you delete your account if you want a copy.",
        "Signed-in devices lists every device on your account. Sign out any you don't recognize.",
        "Drive sync goes one way: Arcula rewrites the sheets, so edits you make in them are lost.",
      ],
      faqs: [
        {
          q: "What does deleting my account do?",
          a: "It permanently removes your profile and all your financial data. It can't be undone, so you must type DELETE to confirm.",
        },
        {
          q: "What does the Google Drive sync do?",
          a: "It keeps one spreadsheet per month in an “Arcula” folder in your Drive. With automatic sync on, a change shows up about 10 minutes later.",
        },
      ],
      suggestedQuestions: [
        "How do I export all my data?",
        "How do I change my currency?",
        "What happens if I delete my account?",
      ],
    },
    pt: {
      title: "Configurações",
      purpose:
        "Gerencie seu perfil e seus dados: nome, moeda, Google Drive, exportação e exclusão da conta.",
      summary: "Seu perfil e seus dados: nome, moeda, Google Drive, exportação e exclusão.",
      keyActions: [
        "Defina seu nome de exibição e escolha o tema e a paleta de cores em Aparência.",
        "Escolha sua moeda (BRL, USD, EUR ou GBP). Só muda a exibição; nada é convertido.",
        "Conecte o Google Drive: uma planilha por mês, atualizada sozinha ou em Sincronizar agora.",
        "Exporte todos os seus dados como um arquivo JSON.",
      ],
      tips: [
        "Exporte seus dados antes de excluir a conta se quiser guardar uma cópia.",
        "Dispositivos conectados lista todos os dispositivos da conta. Desconecte os que não reconhecer.",
        "Sincronização de mão única: o Arcula reescreve as planilhas, então edições nelas se perdem.",
      ],
      faqs: [
        {
          q: "O que acontece ao excluir minha conta?",
          a: "Remove para sempre seu perfil e todos os seus dados financeiros. Não dá para desfazer, por isso você precisa digitar EXCLUIR para confirmar.",
        },
        {
          q: "O que a sincronização com o Google Drive faz?",
          a: "Mantém uma planilha por mês numa pasta “Arcula” no seu Drive. Com a sincronização automática ativada, uma mudança aparece cerca de 10 minutos depois.",
        },
      ],
      suggestedQuestions: [
        "Como exporto todos os meus dados?",
        "Como mudo minha moeda?",
        "O que acontece se eu excluir minha conta?",
      ],
    },
  },
};
