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
  /** 1–2 sentences: what this page is and why it matters. */
  purpose: string;
  /** One short line (about 90 characters at most) for the Learn hub's card. */
  summary: string;
  /** 3–5 "how to" bullets — the static floor, always rendered. */
  keyActions: string[];
  /** 1–3 power tips. */
  tips?: string[];
  /** 2–3 common questions. */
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
      purpose:
        "See how your savings build up month by month once planned income, expenses and wishlist purchases are accounted for — and whether you'll clear your goals.",
      summary: "How your savings grow month by month, and whether they clear your goals.",
      keyActions: [
        "Read the answer at the top: how much you will have at the end of the horizon, and when (or whether) it passes your goals' total.",
        "Pick a horizon (6–24 months) to project into the future.",
        "Set a starting amount to begin from what you've already saved outside your goals.",
        "Read the accumulated-savings line; the shaded band above it adds the CDI yield.",
        "Compare the curve against your combined goals line.",
        "Scan the month-by-month table for each month's net and running total.",
      ],
      tips: [
        "The starting amount defaults to zero, so the projection shows only what you'll add from here — enter what you already have outside your goals. Money in goals already counts toward their total.",
        "Your horizon, starting amount and margin are remembered on this device.",
        "Add or reschedule wishlist items and the projection updates automatically.",
      ],
      faqs: [
        {
          q: "Why doesn't it match my current balance?",
          a: "By default it starts from zero and accumulates future months only, so you see what your plan adds over time. Type the savings you keep outside your goals into the starting amount and the curve begins there, yield included.",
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
        "Veja como suas economias crescem mês a mês depois de considerar renda, gastos e compras da lista de desejos planejados — e se você vai cumprir suas metas.",
      summary: "Como suas economias crescem mês a mês e se elas cobrem suas metas.",
      keyActions: [
        "Leia a resposta no topo: quanto você terá no fim do horizonte, e quando (ou se) passa do total das metas.",
        "Escolha um horizonte (6 a 24 meses) para projetar.",
        "Informe um valor inicial para partir do que você já guardou fora dos cofrinhos.",
        "Leia a linha de economia acumulada; a faixa clara acima dela soma o rendimento do CDI.",
        "Compare a curva com a linha do total das suas metas.",
        "Confira a tabela mês a mês com a sobra e o acumulado de cada mês.",
      ],
      tips: [
        "O valor inicial começa em zero, então a projeção mostra só o que você vai somar daqui pra frente — informe o que já tem fora dos cofrinhos. O dinheiro dos cofrinhos já conta no total das metas.",
        "O horizonte, o valor inicial e a margem ficam salvos neste aparelho.",
        "Adicione ou reagende itens da lista de desejos e a projeção se atualiza sozinha.",
      ],
      faqs: [
        {
          q: "Por que não bate com meu saldo atual?",
          a: "Por padrão ela começa do zero e acumula apenas os meses futuros, para você ver o que o seu plano adiciona ao longo do tempo. Informe no valor inicial quanto você já tem fora dos cofrinhos e a curva parte dali, com rendimento incluído.",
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
        "Your monthly ledger of income and expenses. Everything else in Arcula — budgets, the dashboard, your balance — is built from what you record here.",
      summary: "Your monthly ledger of income and expenses. Everything else builds on it.",
      keyActions: [
        "Add a transaction with the button in the top right (on a phone, the + in the bottom bar).",
        "Choose expense or income first, then pick a category and, for a card purchase, the card.",
        "Its status follows the date: paid (or received) for today or earlier, planned for a later day. Change it, the card, tags or repeat under “More details”.",
        "Make it recurring to repeat it automatically each month.",
      ],
      tips: [
        "The line under the totals says what is overdue and what is still to pay; tap an overdue count to see those transactions.",
        "Filter by month, type, category, status or card to find anything fast. Pick a card to pay its whole bill at once.",
        "Plan ahead by adding upcoming bills as “planned” before they’re due.",
        "On a larger screen, switch the list to Table view to sort by date, amount, category or status, with the total of everything shown in the footer. The page remembers the view you picked.",
        "“More actions” exports the month as CSV or PDF and copies it into the next month. An empty month offers to copy the month before.",
        "Pick a category in the filter bar, then hit “See all months” to see every transaction you have ever recorded in it, grouped by month with a running total.",
      ],
      faqs: [
        {
          q: "What does “planned” vs “paid/received” mean?",
          a: "Planned is money you expect to move but haven’t yet; paid (expenses) and received (income) mark it as done. The projected balance counts both; the line under it shows what has already happened.",
        },
        {
          q: "How do recurring transactions work?",
          a: "Mark a transaction as recurring and Arcula creates it for the coming months as “planned”, so a fixed rent or salary appears every month without re-entering it. Deleting the whole series removes every month of it, paid months included; delete one month on its own to keep the history.",
        },
        {
          q: "Why does a transaction say “Investment” or “Goal deposit”?",
          a: "An investment or a deposit into a goal wrote it. Change it from Investments or Goals: an edit made only here does not reach the investment or the goal.",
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
        "Seu controle mensal de receitas e despesas. Todo o resto no Arcula — orçamentos, painel, seu saldo — é montado a partir do que você registra aqui.",
      summary: "Suas receitas e despesas do mês. Todo o resto do Arcula parte daqui.",
      keyActions: [
        "Adicione uma transação no botão no canto superior direito (no celular, no + da barra de baixo).",
        "Escolha primeiro despesa ou receita, depois a categoria e, numa compra no cartão, o cartão.",
        "O status segue a data: paga (ou recebida) para hoje ou antes, planejada para um dia depois. Mude-o, o cartão, as tags ou a repetição em “Mais detalhes”.",
        "Marque como recorrente para repetir todo mês automaticamente.",
      ],
      tips: [
        "A linha abaixo dos totais mostra o que está atrasado e o que ainda falta pagar; toque na contagem de atrasadas para ver essas transações.",
        "Filtre por mês, tipo, categoria, status ou cartão para achar tudo rápido. Escolha um cartão para pagar a fatura inteira de uma vez.",
        "Planeje-se lançando contas futuras como “planejadas” antes do vencimento.",
        "Numa tela maior, alterne a lista para a visão Tabela para ordenar por data, valor, categoria ou status, com o total do que está sendo exibido no rodapé. A página lembra a visão escolhida.",
        "Em “Mais ações” você exporta o mês em CSV ou PDF e copia o mês para o seguinte. Um mês vazio oferece copiar o mês anterior.",
        "Escolha uma categoria na barra de filtros e toque em “Ver todos os meses” para ver todas as transações que você já registrou nela, agrupadas por mês e com o total acumulado.",
      ],
      faqs: [
        {
          q: "O que significa “planejada” x “paga/recebida”?",
          a: "Planejada é um valor que você espera movimentar mas ainda não; paga (despesas) e recebida (receitas) marcam que já aconteceu. O saldo previsto conta os dois; a linha abaixo dele mostra o que já foi realizado.",
        },
        {
          q: "Como funcionam as transações recorrentes?",
          a: "Marque uma transação como recorrente e o Arcula a cria nos próximos meses como “planejada”, então um aluguel fixo ou salário aparece todo mês sem você relançar. Excluir a série inteira remove todos os meses dela, inclusive os já pagos; exclua só um mês para manter o histórico.",
        },
        {
          q: "Por que uma transação aparece como “Investimento” ou “Depósito no cofrinho”?",
          a: "Ela foi criada por um investimento ou por um depósito em um cofrinho. Altere em Investimentos ou Cofrinhos: uma edição feita só aqui não chega ao investimento nem ao cofrinho.",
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
        "A manual portfolio tracker. You record each position and mark its current value yourself — Arcula doesn’t pull live quotes — and it works out your return.",
      summary: "Track each position by hand and see its return against CDI.",
      keyActions: [
        "Add a position with its type, institution and invested amount.",
        "Record an aporte, resgate or provento as the money moves.",
        "Press “Update value” on a position’s card to mark it to market and unlock your return.",
        "Set a target value to track how close the position is to where you want it.",
        "Read your return, annualized rate (XIRR) and % of CDI per asset and across the portfolio.",
      ],
      tips: [
        'Investing is spending from the month\'s point of view: a new position and every aporte write one transaction into the month (under an "Investments" category Arcula creates for you), so your balance drops the way it did in your bank account. A resgate writes the money back in as income. Delete the investment or the movement and its transaction goes with it. For money that never left your account, like a card cashback, untick "Add to this month\'s transactions" when you add it; you can also delete just the transaction on the Transactions page.',
        "A position only shows a return once you’ve marked its current value — until then it’s just the invested amount.",
        "The target is optional: set one and the card shows a bar comparing the position’s current value against it. Only invested money counts — a planned position or a planned aporte doesn’t move the bar.",
        "Use planned vs active: planned is something you intend to buy; active is money already invested and counted in your portfolio. Once the money moves, “Confirm investment” on the card (or “Confirm” on a planned aporte) makes it active.",
        "“This month” at the top follows the month selector in its heading; “Your portfolio today” and the positions below show where things stand now, whatever the month.",
        "The portfolio breakdown weighs each position by its current value (the invested amount until you mark one). The 12-month CDI projection covers only the positions whose benchmark is CDI: stocks, FIIs, crypto and the rest stay out of it.",
      ],
      faqs: [
        {
          q: "What’s the difference between planned and active?",
          a: "Active positions hold money you’ve actually invested — they count toward your portfolio and returns. Planned positions are ones you intend to make later, so you can map out future investments without affecting today’s totals.",
        },
        {
          q: "What is XIRR?",
          a: "XIRR is your annualized, money-weighted return: it accounts for the timing and size of every aporte and resgate, so it’s a fair yearly rate to compare against CDI even with irregular amounts.",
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
        "Um acompanhamento manual da carteira. Você registra cada posição e marca o valor atual você mesmo — o Arcula não busca cotações ao vivo — e ele calcula sua rentabilidade.",
      summary: "Acompanhe cada posição à mão e veja o rendimento contra o CDI.",
      keyActions: [
        "Adicione uma posição com tipo, instituição e valor investido.",
        "Registre um aporte, resgate ou provento conforme o dinheiro se movimenta.",
        "Toque em “Atualizar valor” no card da posição para marcar a mercado e liberar sua rentabilidade.",
        "Defina um valor alvo para acompanhar o quanto a posição já chegou perto de onde você quer.",
        "Acompanhe rentabilidade, taxa anualizada (XIRR) e % do CDI por ativo e na carteira toda.",
      ],
      tips: [
        'Investir é um gasto do ponto de vista do mês: uma posição nova e cada aporte criam uma transação no mês (na categoria "Investimentos", que o Arcula cria para você), então seu saldo cai como caiu na sua conta. Um resgate devolve o dinheiro como receita. Apague o investimento ou a movimentação e a transação vai junto. Para dinheiro que não saiu da sua conta, como um cashback do cartão, desmarque "Lançar nas transações do mês" ao adicionar; também dá para excluir só a transação em Transações.',
        "Uma posição só mostra rentabilidade depois que você marca o valor atual — até lá fica só o valor investido.",
        "O alvo é opcional: defina um e o card mostra uma barra comparando o valor atual da posição com ele. Só conta o dinheiro investido — uma posição planejada ou um aporte planejado não mexe na barra.",
        "Use planejado x ativo: planejado é algo que você pretende comprar; ativo é dinheiro já investido e contado na carteira. Quando o dinheiro sair, “Confirmar investimento” no card (ou “Confirmar” num aporte planejado) torna ele ativo.",
        "“Neste mês”, no topo, segue o seletor de mês do próprio título; “Sua carteira hoje” e as posições abaixo mostram a situação de agora, em qualquer mês.",
        "A composição da carteira pesa cada posição pelo valor atual (o valor investido até você marcar um). A projeção de 12 meses pelo CDI cobre só as posições com indexador CDI: ações, FIIs, cripto e o resto ficam de fora.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre planejado e ativo?",
          a: "Posições ativas têm dinheiro de fato investido — entram na sua carteira e na rentabilidade. Posições planejadas são as que você pretende fazer mais tarde, então dá para mapear investimentos futuros sem afetar os totais de hoje.",
        },
        {
          q: "O que é XIRR?",
          a: "XIRR é sua rentabilidade anualizada e ponderada pelo dinheiro: considera o momento e o tamanho de cada aporte e resgate, então é uma taxa anual justa para comparar com o CDI mesmo com valores irregulares.",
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
        "Your month at a glance: what you can still spend, whether the plan is on track, and where your money went. It reads only the month you’ve selected.",
      summary: "Your month at a glance: what you can still spend and where the money went.",
      keyActions: [
        "Pick the month with the selector in the top right — everything updates to it. Press [ and ] to step months, and “This month” brings you back.",
        "Start at “Still available to spend”: your income after fixed costs, your monthly aporte and goal deposits — the budget you can actually spend, and the daily pace to hold it.",
        "Check “How the plan is doing”: budgets over their limit, overdue bills, a wishlist that doesn’t fit and heavily committed future income, each linking to where you fix it.",
        "Read the projected balance: income minus expenses, scheduled ones included, what has already happened, and the change vs. last month.",
        "Use the category lists to see spending and income by category, with paid and scheduled apart in each bar.",
        "Follow the trend bars to compare this month and the next five side by side, planned entries included.",
        "For AI takes on your month — insights, health score, anomalies and the cash-flow forecast — open AI Review.",
      ],
      tips: [
        "A new account shows a getting-started checklist until you add income, an expense and a budget.",
        "Scheduled amounts are hatched in the category bars so you can tell them from what’s already paid or received.",
        "With wishlist items planned for the month, “still available to spend” says what is left after buying them.",
        "“Show the breakdown” opens the line-by-line arithmetic behind “still available to spend” — it stays open next time.",
        "With an investment budget set, the card shows your monthly investment — the aporte you committed to, as a share of income if that's how you set it — and, if you added one, the stretch goal: how much of the extra fits in today's slack, or that there is none this month.",
      ],
      faqs: [
        {
          q: "Why is my balance different from my bank?",
          a: "Arcula’s balance is income minus expenses for the selected month, based on what you’ve recorded — not a live bank balance. Planned items you haven’t marked paid/received still count toward the month’s totals.",
        },
        {
          q: "Why is “still available to spend” lower than my balance?",
          a: "The balance tells you what will be left over; “still available” claims your commitments first. Your monthly aporte (the target on an investment budget), your fixed costs and installments, your goal deposits and any buffer come off the top, so the number left is genuinely free to spend. Card purchases count the day you make them, not the day the invoice is paid.",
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
        "Seu mês num relance: quanto ainda dá para gastar, se o plano está em dia e para onde o dinheiro foi. Ele lê só o mês que você selecionou.",
      summary: "Seu mês num relance: quanto ainda dá para gastar e para onde foi o dinheiro.",
      keyActions: [
        "Escolha o mês no seletor no canto superior direito — tudo se atualiza para ele. Use [ e ] para trocar de mês, e “Mês atual” volta para o mês de hoje.",
        "Comece pelo “Ainda posso gastar”: sua renda depois dos custos fixos, do aporte do mês e dos depósitos em metas — o orçamento que sobra de verdade, com o ritmo diário para segurá-lo.",
        "Confira “Como está o plano”: orçamentos estourados, contas vencidas, desejos que não cabem e renda futura muito comprometida, cada um com link para onde se resolve.",
        "Leia o saldo previsto do mês: receitas menos despesas, com o que ainda está agendado, o que já foi realizado e a variação vs. o mês passado.",
        "Use as listas por categoria para ver gastos e receitas, com pago e agendado separados em cada barra.",
        "Acompanhe as barras de tendência para comparar este mês e os próximos cinco lado a lado, com os lançamentos planejados.",
        "Para a leitura da IA sobre seu mês — insights, saúde financeira, anomalias e previsão de fluxo — abra a Análise de IA.",
      ],
      tips: [
        "Uma conta nova mostra um checklist inicial até você lançar receita, despesa e um orçamento.",
        "Valores agendados aparecem hachurados nas barras das categorias, separados do que já foi pago ou recebido.",
        "Com desejos planejados para o mês, o “ainda posso gastar” diz quanto sobra depois de comprá-los.",
        "“Ver a conta” abre o cálculo linha a linha por trás do “ainda posso gastar” — e continua aberto na próxima vez.",
        "Com um orçamento de investimentos definido, o card mostra o aporte do mês — o aporte que você se comprometeu a fazer, como percentual da renda se foi assim que você definiu — e, se você adicionou uma, a meta estendida: quanto do extra cabe na folga de hoje, ou que não há folga este mês.",
      ],
      faqs: [
        {
          q: "Por que meu saldo é diferente do banco?",
          a: "O saldo do Arcula é receitas menos despesas do mês selecionado, com base no que você registrou — não é o saldo ao vivo do banco. Itens planejados que você ainda não marcou como pagos/recebidos também entram nos totais do mês.",
        },
        {
          q: "Por que “ainda posso gastar” é menor que meu saldo?",
          a: "O saldo diz o que vai sobrar; o “ainda posso gastar” reserva seus compromissos antes. Seu aporte mínimo (a meta de um orçamento de investimentos), custos fixos e parcelas, depósitos em metas e a margem saem por cima — o que resta é o que está livre de verdade. Compras no cartão contam no dia em que você faz, não no dia em que a fatura é paga.",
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
        "Register your cards and see, under each one, its statement for the month, how much of its limit is used, and the installment purchases on it: what they take per month and what is left to pay.",
      summary: "Your cards, with each one's statement, used limit and installments.",
      keyActions: [
        "Add a card with its name, limit, closing day and due day.",
        "See each card's statement closing in the month you pick: its total, when it closes and is due, and how much of it is paid.",
        "See how much of each card's limit is used and how much is still available.",
        "See each card's active installment purchases, what they take per month and what is left.",
        "Hit “New installment purchase” under a card to record one already on that card.",
        "Tag a transaction or an installment purchase with a card to keep track of what you put on it.",
      ],
      tips: [
        "The statement runs from the day after last month's closing day through this month's closing day, so a purchase right after closing lands on next month's statement.",
        "The used limit counts every unpaid expense on the card, future installments included, the way banks hold the whole purchase. Purchases you are only planning stay out of it.",
      ],
      faqs: [
        {
          q: "What’s the difference between closing day and due day?",
          a: "The closing day is when the card's statement period ends; anything bought after it goes on the next bill. The due day is when you pay that closed bill — usually a week or two later. Arcula uses both to build each card's statement and its due date.",
        },
        {
          q: "Where do the installment figures under each card come from?",
          a: "From the installment purchases on the card that are bought and not paid off yet: one installment of each, added up, is what they take per month, and what is left is the total minus what is already paid. Planned purchases stay out.",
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
        "Cadastre seus cartões e veja, embaixo de cada um, a fatura do mês, quanto do limite está usado e as compras parceladas nele: quanto tiram por mês e quanto falta pagar.",
      summary: "Seus cartões, com a fatura, o limite usado e as parcelas de cada um.",
      keyActions: [
        "Adicione um cartão com nome, limite, dia de fechamento e dia de vencimento.",
        "Veja a fatura de cada cartão que fecha no mês escolhido: o total, quando fecha e vence, e quanto já foi pago.",
        "Veja quanto do limite de cada cartão está usado e quanto ainda está disponível.",
        "Veja as compras parceladas ativas de cada cartão, quanto tiram por mês e quanto falta.",
        "Toque em “Nova compra parcelada” embaixo de um cartão para registrar uma já nesse cartão.",
        "Vincule uma transação ou uma compra parcelada a um cartão para acompanhar o que você passou nele.",
      ],
      tips: [
        "A fatura vai do dia seguinte ao fechamento do mês anterior até o fechamento deste mês, então uma compra logo depois do fechamento cai na fatura do mês seguinte.",
        "O limite usado soma todo gasto não pago no cartão, parcelas futuras inclusive, como os bancos fazem ao reservar a compra inteira. Compras que você só está planejando ficam de fora.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre fechamento e vencimento?",
          a: "O dia de fechamento é quando o período da fatura termina; o que for comprado depois cai na próxima fatura. O dia de vencimento é quando você paga a fatura fechada — normalmente uma ou duas semanas depois. O Arcula usa os dois para montar a fatura de cada cartão e a data de vencimento.",
        },
        {
          q: "De onde vêm os valores das parcelas embaixo de cada cartão?",
          a: "Das compras parceladas no cartão que já foram feitas e ainda não foram quitadas: uma parcela de cada, somadas, é o que tiram por mês, e o que falta é o total menos o que já foi pago. As compras planejadas ficam de fora.",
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
        "Record an installment purchase (parcelado) once and Arcula spreads it into one monthly expense per installment, so each month shows only what you actually owe that month.",
      summary:
        "Record an installment purchase once; each month shows only that month's installment.",
      keyActions: [
        "Add a purchase with its total, number of installments and first date.",
        "Preview the amount per installment and the last date before saving.",
        "Optionally link it to a card and a goal, and pick a category.",
        "Mark already-elapsed installments as paid for a backdated purchase.",
        "Switch to the Timeline view to see all active purchases month by month, with monthly totals and one-tap paid toggles (with undo).",
        "Switch to the Table view to compare purchases side by side — sort by total, remaining, next payment or completion date, with totals in the footer. The Month view lists one month's installments by card.",
        "Search by purchase name or card to narrow every view — the summary above stays whole-portfolio.",
        "A late installment gets an “Overdue” badge, and a line at the top says how many and how much; “Show” narrows every view to those purchases.",
        "Hit “Only 2x+” to hide the one-off purchases and leave just what's actually split over months.",
        "Tick “I haven’t bought this yet” to plan a purchase you’re still weighing up, then confirm it once you actually buy.",
        "Open a purchase's “⋯” menu, then “Manage installments”, to select installments and mark them paid, recategorize them, move them to another card or delete them together.",
      ],
      tips: [
        "Changing the number of installments or the start date rebuilds the unpaid ones — anything already paid stays exactly where it is.",
        "Deleting installments re-derives the purchase’s total and length from the ones that are left.",
      ],
      faqs: [
        {
          q: "How does one purchase become monthly transactions?",
          a: "Arcula divides the total by the number of installments and creates one child expense per month starting from the first date. Each installment shows up as a normal transaction in its own month.",
        },
        {
          q: "How do I edit or remove an installment?",
          a: "Editing the purchase updates its title, card, goal, category and notes across every installment. For individual installments, open “Manage installments”, select the ones you want and apply the change — or delete them, which shortens the plan and lowers its total to match.",
        },
        {
          q: "What does a planned purchase do to my numbers?",
          a: "Exactly what the real thing would. The installments are created the same way, so your month, your budgets and “still available” all answer “what happens if I buy this”. Nothing is ever marked paid until you confirm the purchase.",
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
        "Registre uma compra parcelada uma vez e o Arcula a distribui em uma despesa por parcela ao mês, então cada mês mostra só o que você realmente deve naquele mês.",
      summary: "Registre uma compra parcelada uma vez; cada mês mostra só a parcela dele.",
      keyActions: [
        "Adicione uma compra com o total, o número de parcelas e a primeira data.",
        "Veja a prévia do valor por parcela e da última data antes de salvar.",
        "Opcionalmente vincule a um cartão e a uma meta, e escolha uma categoria.",
        "Marque parcelas já vencidas como pagas no caso de uma compra retroativa.",
        "Alterne para a visão Linha do tempo para ver todas as compras ativas mês a mês, com totais mensais e marcação de pagamento em um toque (com desfazer).",
        "Alterne para a visão Tabela para comparar as compras lado a lado — ordene por total, restante, próxima parcela ou conclusão prevista, com totais no rodapé. A visão Mês lista as parcelas de um mês por cartão.",
        "Busque por nome da compra ou cartão para filtrar todas as visões — o resumo acima continua sendo da carteira inteira.",
        "Uma parcela atrasada ganha o selo “Atrasada”, e uma linha no topo diz quantas são e quanto somam; “Ver” filtra todas as visões para essas compras.",
        "Toque em “Só parceladas” para esconder as compras à vista e deixar só o que está dividido em vários meses.",
        "Marque “Ainda não comprei isso” para planejar uma compra que você ainda está pensando, e confirme quando comprar de verdade.",
        "Abra o menu “⋯” de uma compra e depois “Gerenciar parcelas” para selecionar parcelas e marcá-las como pagas, recategorizá-las, movê-las para outro cartão ou excluí-las de uma vez.",
      ],
      tips: [
        "Mudar o número de parcelas ou a data inicial refaz as não pagas — o que já foi pago fica exatamente onde está.",
        "Excluir parcelas recalcula o total e a quantidade da compra a partir das que sobraram.",
      ],
      faqs: [
        {
          q: "Como uma compra vira transações mensais?",
          a: "O Arcula divide o total pelo número de parcelas e cria uma despesa filha por mês a partir da primeira data. Cada parcela aparece como uma transação normal no seu próprio mês.",
        },
        {
          q: "Como edito ou removo uma parcela?",
          a: "Editar a compra atualiza título, cartão, meta, categoria e observações em todas as parcelas. Para parcelas específicas, abra “Gerenciar parcelas”, selecione as que quiser e aplique a mudança — ou exclua-as, o que encurta o plano e baixa o total junto.",
        },
        {
          q: "O que uma compra planejada faz com os meus números?",
          a: "Exatamente o que a compra de verdade faria. As parcelas são criadas do mesmo jeito, então o mês, os orçamentos e o “ainda posso gastar” respondem “o que acontece se eu comprar isso”. Nada é marcado como pago até você confirmar a compra.",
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
      purpose:
        "Set money aside for a purpose — a trip, an emergency fund, a new phone. Each goal has an opening amount, contributions that build it up and, if you want, a target and a deadline.",
      summary: "Set money aside for a purpose, with a target and a deadline if you want.",
      keyActions: [
        "Create a goal with a name, opening amount (R$ 0 is fine) and (optional) target and deadline.",
        "Add a contribution as you put money in. Mark it planned if you haven't yet, then confirm it from the goal's history.",
        "Watch the progress bar fill toward the target. Goals past their deadline come first, with a shortcut to adjust it.",
        "Set a deadline to pace how much to save each month: a goal with a target and a deadline shows what to put away per month to get there.",
        "Open a goal's spending to see the purchases paid from it.",
      ],
      tips: [
        'Putting money in a goal writes one transaction into the month (under a "Goals" category Arcula creates for you), so your balance reflects it without you recording the same money twice. Delete the contribution and its transaction goes with it.',
        "A planned contribution doesn't count in the goal until you confirm it.",
        "Deleting a goal deletes its contributions and their transactions too. Spending paid from it stays, without the link.",
        "A goal without a target still tracks your balance — the target just unlocks the progress bar.",
      ],
      faqs: [
        {
          q: "How are goals different from budgets?",
          a: "A goal (cofrinho) is a pot of money you grow over time toward a target. A budget is a monthly spending ceiling that resets each month. Goals ask “how much have I saved?”; budgets ask “did I stay under my limit this month?”.",
        },
        {
          q: "Why is “Available” lower than my progress?",
          a: "Progress counts what you saved (opening amount plus confirmed contributions). Available also takes off what you spent from the goal.",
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
      purpose:
        "Separe dinheiro com um propósito — uma viagem, uma reserva de emergência, um celular novo. Cada cofrinho tem um valor inicial, aportes que o fazem crescer e, se você quiser, uma meta e um prazo.",
      summary: "Separe dinheiro para um objetivo, com meta e prazo se quiser.",
      keyActions: [
        "Crie um cofrinho com nome, valor inicial (pode ser R$ 0) e (opcional) meta e prazo.",
        "Adicione um aporte conforme você guarda dinheiro. Marque como planejado se ainda não fez e confirme depois no histórico do cofrinho.",
        "Acompanhe a barra de progresso encher rumo à meta. Cofrinhos com prazo vencido aparecem primeiro, com um atalho para ajustar o prazo.",
        "Defina um prazo para dosar quanto guardar por mês: um cofrinho com meta e prazo mostra quanto guardar por mês para chegar lá.",
        "Abra os gastos de um cofrinho para ver as compras pagas com ele.",
      ],
      tips: [
        'Guardar no cofrinho cria uma transação no mês (na categoria "Cofrinhos", que o Arcula cria para você), então seu saldo reflete o depósito sem você registrar o mesmo dinheiro duas vezes. Apague o depósito e a transação vai junto.',
        "Um aporte planejado não conta no cofrinho até você confirmar.",
        "Excluir um cofrinho exclui os aportes e as transações deles. Gastos pagos com ele continuam, sem o vínculo.",
        "Um cofrinho sem meta ainda acompanha seu saldo — a meta só libera a barra de progresso.",
      ],
      faqs: [
        {
          q: "Qual a diferença entre cofrinhos e orçamentos?",
          a: "Um cofrinho é um valor que você acumula ao longo do tempo rumo a uma meta. Um orçamento é um teto de gasto mensal que zera a cada mês. Cofrinhos perguntam “quanto já guardei?”; orçamentos perguntam “fiquei dentro do limite este mês?”.",
        },
        {
          q: "Por que o “Disponível” é menor que o progresso?",
          a: "O progresso conta o que você guardou (valor inicial mais aportes confirmados). O disponível também desconta o que você gastou do cofrinho.",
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
        "Set a monthly spending limit for a group of categories, or a target for what you invest and put into goals, so you can see planned vs. actual and catch overspending early.",
      summary: "Monthly limits for groups of categories, so you catch overspending early.",
      keyActions: [
        "Create a budget with a name and a default monthly target.",
        "Choose what it tracks: expense categories, investments or goal deposits.",
        "Choose the categories (or items) that feed it. An item sits in one budget at a time: choosing one that another budget holds moves it, and the dialog says which budget it is in.",
        'Watch actual vs. target each month — the bar fills as you spend. "Edit this month" sets a target for one month only.',
      ],
      tips: [
        "Budgets show up on the dashboard so you can track them without leaving the home page. A budget over its target is named under the totals, with a link to its card.",
        '"Outside budgets" is the month\'s spending in categories no budget tracks, so you can see what the totals leave out and add those categories to a budget.',
        "An investment budget can set its target as a share of your expected income — say 20% — so the monthly commitment follows what you earn, with the default amount as the fallback for a month with no income on file. Add a stretch goal for the extra you'd like to invest when the month leaves room; it is never claimed off the top.",
      ],
      faqs: [
        {
          q: "Why does a budget turn red?",
          a: "A budget goes red when its actual for the month passes the monthly target — you’ve spent more than you planned for that group. It’s the early warning to ease off before month-end.",
        },
        {
          q: "Can I budget income or savings, not just spending?",
          a: "Yes. Set the source to investments or goal deposits to turn a budget into a savings target — the bar then tracks how much you’ve put in each month, not what you’ve spent.",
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
        "Defina um limite mensal de gastos para um grupo de categorias, ou uma meta para o que você investe e guarda nos cofrinhos, para ver planejado x real e perceber excessos cedo.",
      summary: "Limites mensais por grupo de categorias, para perceber excessos cedo.",
      keyActions: [
        "Crie um orçamento com nome e meta mensal padrão.",
        "Escolha o que ele acompanha: categorias de despesa, investimentos ou depósitos em cofrinhos.",
        "Escolha as categorias (ou itens) que o alimentam. Cada item fica em um orçamento só: escolher um que está em outro orçamento o move, e o diálogo mostra em qual ele está.",
        'Acompanhe real x meta a cada mês — a barra enche conforme você gasta. "Editar este mês" define uma meta só para aquele mês.',
      ],
      tips: [
        "Os orçamentos aparecem no painel para você acompanhá-los sem sair da página inicial. Um orçamento acima da meta aparece embaixo dos totais, com um link para o card dele.",
        '"Fora dos orçamentos" é o gasto do mês em categorias que nenhum orçamento acompanha: mostra o que os totais deixam de fora e deixa você incluir essas categorias em um orçamento.',
        "Um orçamento de investimentos pode definir a meta como um percentual da renda esperada — 20%, digamos — e aí o compromisso mensal acompanha o que você ganha, com o valor padrão valendo para um mês sem renda registrada. Adicione uma meta estendida para o extra que você gostaria de investir quando o mês deixar folga; ela nunca é reservada antes dos gastos.",
      ],
      faqs: [
        {
          q: "Por que um orçamento fica vermelho?",
          a: "Um orçamento fica vermelho quando o realizado do mês passa da meta mensal — você gastou mais do que planejou para aquele grupo. É o alerta antecipado para segurar antes do fim do mês.",
        },
        {
          q: "Dá para orçar receita ou poupança, não só gasto?",
          a: 'Sim. Escolha investimentos ou depósitos em cofrinhos em "O que este orçamento acompanha" para transformar o orçamento em uma meta de poupança — a barra passa a acompanhar quanto você aportou no mês, não quanto gastou.',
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
        "Park the things you want to buy before committing. Set priority and a target date, then mark them bought when the time comes.",
      summary: "Park what you want to buy, set a priority and a date, and decide calmly.",
      keyActions: [
        "Add an item with its price and a planned date.",
        "Sort it as short-term or long-term, and reorder within each list.",
        "Optionally link it to a goal you’re saving toward.",
        "Press “Bought it” once you’ve bought an item. It stays in the month you bought it, marked as bought, so you can see what each month cost; the confirmation offers to undo it or to record the expense.",
        "Check the fit badge on each item: whether it still lands inside what that month has free to spend. Each month’s header spells out what is free, what is still to buy and what is left or short.",
        "Schedule, move, edit or delete an item from its “More actions” menu.",
      ],
      tips: [
        "Reorder items to keep your true priorities at the top of each list.",
        "Fit is judged in list order — each item is charged against what the ones above it left, so reordering is how you decide which purchases survive the month.",
      ],
      faqs: [
        {
          q: "How does the wishlist relate to budgets and goals?",
          a: "A wishlist item is just an intention — it doesn’t spend money on its own. Link it to a goal to save toward it; when you buy it, record the expense as a transaction so it hits your budgets and balance.",
        },
        {
          q: "What does “fits” mean on an item?",
          a: "It compares the item against what that month has genuinely free — income after fixed costs, your monthly aporte, goal deposits and what you’ve already spent — with the items above it in the list charged first. Months with no expected income recorded show no verdict, and the check runs up to two years out.",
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
        "Guarde o que você quer comprar antes de se comprometer. Defina prioridade e uma data planejada, e marque como comprado na hora certa.",
      summary: "Guarde o que quer comprar, defina prioridade e data e decida com calma.",
      keyActions: [
        "Adicione um item com preço e uma data planejada.",
        "Classifique como curto ou longo prazo e reordene dentro de cada lista.",
        "Opcionalmente vincule a uma meta para a qual você está poupando.",
        "Toque em “Comprei” quando comprar um item. Ele fica no mês da compra, marcado como comprado, para você ver quanto cada mês custou; o aviso oferece desfazer ou registrar a despesa.",
        "Veja o selo de cada item: se ele ainda cabe no que aquele mês tem livre para gastar. O cabeçalho de cada mês mostra o que está livre, o que falta comprar e quanto sobra ou falta.",
        "Agende, mova, edite ou exclua um item pelo menu “Mais ações”.",
      ],
      tips: [
        "Reordene os itens para manter suas reais prioridades no topo de cada lista.",
        "O “cabe” é calculado na ordem da lista — cada item é descontado do que os de cima deixaram, então reordenar é como você decide quais compras sobrevivem ao mês.",
      ],
      faqs: [
        {
          q: "Como a lista de desejos se relaciona com orçamentos e metas?",
          a: "Um item da lista é só uma intenção — ele não gasta dinheiro sozinho. Vincule-o a uma meta para poupar; ao comprá-lo, registre a despesa como transação para que entre nos seus orçamentos e no saldo.",
        },
        {
          q: "O que significa “cabe” num item?",
          a: "Ele compara o item com o que aquele mês tem livre de verdade — renda depois dos custos fixos, do aporte mínimo, dos depósitos em metas e do que você já gastou — descontando primeiro os itens acima dele na lista. Meses sem renda registrada não mostram veredito, e o cálculo vai até dois anos à frente.",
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
        "Keep the things you'll buy together in one named list, like a party or a new room, and plan the whole list into a month of your wishlist as one entry.",
      summary: "Things you'll buy together in one list, planned into a month as one entry.",
      keyActions: [
        "Create a list and add items with a unit price and a quantity. Type a name and press Enter for a quick add.",
        "Add a store, a link and notes to an item from its edit form.",
        "Tick items as you buy them, or “Mark all as bought” at once. The bar shows how much of the list's money is already spent, and “Bought at the end” moves the bought ones down.",
        "Use “Add to month” to put the list in your wishlist once it has items with a price. Its entry is the list's total and follows the list as it changes, and the list shows whether it fits that month.",
        "Move the entry between months in the wishlist, like any other item.",
      ],
      tips: [
        "From the wishlist, “Add purchase list” plans any list that isn't in a month yet. The list icon on a month header prefills that month.",
        "Delete the list's entry in the wishlist to take the list out of that month. The list and its items stay.",
      ],
      faqs: [
        {
          q: "Why can't I change the price of a list's wishlist entry?",
          a: "The entry stands for the whole list, so its price is always the list's total. Add, edit or remove items on the list and the entry updates by itself.",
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
        "Junte numa lista com nome o que você vai comprar de uma vez, como uma festa ou um quarto novo, e planeje a lista inteira num mês da lista de desejos, como uma única entrada.",
      summary: "O que você vai comprar junto numa lista, planejada num mês como um item.",
      keyActions: [
        "Crie uma lista e adicione itens com preço unitário e quantidade. Digite o nome e aperte Enter para adicionar rápido.",
        "Coloque loja, link e observações num item pelo formulário de edição.",
        "Marque os itens conforme compra, ou use “Marcar todos como comprados” de uma vez. A barra mostra quanto do dinheiro da lista já foi gasto, e “Comprados no fim” leva os comprados para baixo.",
        "Use “Planejar num mês” para colocar a lista na lista de desejos quando ela tiver itens com preço. A entrada tem o total da lista e acompanha as mudanças nela, e a lista mostra se cabe naquele mês.",
        "Mude a entrada de mês na lista de desejos, como qualquer outro item.",
      ],
      tips: [
        "Na lista de desejos, “Adicionar lista de compras” planeja qualquer lista que ainda não está num mês. O ícone de lista no cabeçalho de um mês já preenche aquele mês.",
        "Exclua a entrada da lista na lista de desejos para tirar a lista daquele mês. A lista e os itens continuam.",
      ],
      faqs: [
        {
          q: "Por que não consigo mudar o preço da entrada de uma lista?",
          a: "A entrada representa a lista inteira, então o preço é sempre o total da lista. Adicione, edite ou remova itens da lista e a entrada se atualiza sozinha.",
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
        "The labels that power everything: every transaction, chart and budget is organized by category. Arcula seeds a Brazilian starter set you can edit.",
      summary: "The labels every transaction, chart and budget is organized by.",
      keyActions: [
        "Create a category and choose its type: expense or income.",
        "Give it an emoji and a color so it stands out in charts.",
        "Edit or rename categories anytime to match how you think.",
        "Reuse the same categories across transactions, imports and budgets. Each expense category shows the budget it feeds.",
        "Delete a category in use by moving its transactions to another category of the same type first; the dialog asks where.",
      ],
      tips: [
        "Fewer, broader categories are easier to read on the dashboard than dozens of tiny ones.",
        'Categories marked "Automatic" (Investments, Withdrawals, Goals) hold the entries Arcula writes for investments and goal deposits. You can change their icon and color, but their name and type stay fixed so the app keeps finding them.',
      ],
      faqs: [
        {
          q: "What’s the difference between expense and income (receivable)?",
          a: "An expense category is for money going out; an income (receivable) category is for money coming in. The type controls which transactions and which charts a category can appear in.",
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
        "Os rótulos que movem tudo: cada transação, gráfico e orçamento é organizado por categoria. O Arcula já traz um conjunto inicial brasileiro que você pode editar.",
      summary: "Os rótulos que organizam cada transação, gráfico e orçamento.",
      keyActions: [
        "Crie uma categoria e escolha o tipo: despesa ou receita.",
        "Dê um emoji e uma cor para ela se destacar nos gráficos.",
        "Edite ou renomeie categorias quando quiser, do seu jeito.",
        "Reaproveite as mesmas categorias em transações, importações e orçamentos. Cada categoria de despesa mostra o orçamento que ela alimenta.",
        "Para excluir uma categoria em uso, mova as transações dela para outra categoria do mesmo tipo; o diálogo pergunta para qual.",
      ],
      tips: [
        "Poucas categorias mais amplas são mais fáceis de ler no painel do que dezenas minúsculas.",
        'As categorias marcadas como "Automática" (Investimentos, Resgates, Cofrinhos) guardam os lançamentos que o Arcula faz para investimentos e cofrinhos. Você pode mudar o ícone e a cor, mas o nome e o tipo ficam fixos para o app continuar a encontrá-las.',
      ],
      faqs: [
        {
          q: "Qual a diferença entre despesa e receita?",
          a: "Uma categoria de despesa é para dinheiro que sai; uma de receita é para dinheiro que entra. O tipo controla em quais transações e em quais gráficos a categoria pode aparecer.",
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
        "Bring in a CSV from your bank or card and turn each line into a transaction. You review every row before anything is saved.",
      summary: "Turn a bank or card CSV into transactions, reviewing every row first.",
      keyActions: [
        "Drag a CSV onto the page (or click to choose one) and optionally point it at a card (existing or new).",
        "Click Analyze file: the AI reads each line and suggests a category.",
        "For each row, set expense or income and pick a category. Rows still missing one are counted next to the Import button.",
        "Include or leave out rows (or all at once), check the totals at the bottom, then import.",
      ],
      tips: [
        "Likely duplicates are unchecked by default — scan them before importing.",
        "A detected installment row can be expanded into its installments during review.",
        "Picked a category for one Uber ride? “Apply to matching rows” gives it to every row with the same name.",
      ],
      faqs: [
        {
          q: "Which file works?",
          a: "A .csv file of up to 2 MB with a date, a description and an amount for each purchase. The CSV exports of Nubank, Itaú, Inter and similar banks and cards work. Each line becomes a row you can edit, flip between expense and income, or leave out — nothing is imported until you confirm.",
        },
        {
          q: "Will it create duplicates?",
          a: "Rows that look like duplicates of existing transactions are detected and left unchecked, so you decide whether to bring them in rather than importing them silently.",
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
        "Traga um CSV do seu banco ou cartão e transforme cada linha em transação. Você revisa cada linha antes de salvar qualquer coisa.",
      summary: "Transforme o CSV do banco ou do cartão em transações, revisando cada linha.",
      keyActions: [
        "Arraste um CSV para a página (ou clique para escolher) e, se quiser, aponte para um cartão (existente ou novo).",
        "Clique em Analisar arquivo: a IA lê cada linha e sugere uma categoria.",
        "Em cada linha, defina despesa ou receita e escolha uma categoria. As linhas que ainda não têm uma aparecem contadas ao lado do botão Importar.",
        "Inclua ou deixe de fora linhas (ou todas de uma vez), confira os totais no rodapé e importe.",
      ],
      tips: [
        "Prováveis duplicatas vêm desmarcadas por padrão — confira antes de importar.",
        "Uma linha de parcelamento detectada pode ser expandida em suas parcelas na revisão.",
        "Escolheu a categoria de uma corrida de Uber? “Aplicar a linhas iguais” passa a mesma categoria para todas as linhas com o mesmo nome.",
      ],
      faqs: [
        {
          q: "Que arquivo funciona?",
          a: "Um arquivo .csv de até 2 MB, com data, descrição e valor de cada compra. Os CSVs exportados por Nubank, Itaú, Inter e bancos e cartões parecidos funcionam. Cada linha vira uma linha que você pode editar, trocar entre despesa e receita ou deixar de fora — nada é importado até você confirmar.",
        },
        {
          q: "Vai criar duplicatas?",
          a: "Linhas que parecem duplicatas de transações existentes são detectadas e deixadas desmarcadas, então você decide se as traz, em vez de importá-las silenciosamente.",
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
        "An AI chat that reads your own Arcula data and answers questions about your money in plain language.",
      summary: "An AI chat that reads your own data and answers in plain language.",
      keyActions: [
        "Ask a question in plain language about your finances.",
        "Tap a suggested question to get started fast.",
        "Follow up — it keeps the thread’s context.",
        "Ask it to summarize a month, a category or your overall spending.",
        "Reopen a past conversation from the history list, or start a fresh one.",
        "Tell it something to remember — a goal, a limit — and it will bring it up later.",
        "Ask it to add, change or delete something and it will propose the exact action for you to approve.",
      ],
      tips: [
        "Be specific — name a month or category to get a sharper answer.",
        "Open Memory to see everything it remembers about you, and delete anything you'd rather it forgot.",
        "Read the whole card before approving a change — it shows every field of what will be written.",
      ],
      faqs: [
        {
          q: "What can it answer?",
          a: "Things grounded in your data: how much you spent on a category, this month’s balance, your biggest expenses, how a month compares to the last. Try “How much did I spend on food this month?” or “What were my top expenses?”.",
        },
        {
          q: "Does it see my data?",
          a: "Yes — it reads your transactions, budgets and goals to answer, but only yours. It can’t fetch live bank balances or anything you haven’t recorded in Arcula.",
        },
        {
          q: "What does it remember between conversations?",
          a: "Durable things you tell it about yourself — goals, preferences and limits, like “saving for a trip in December”. Figures are never remembered; those are read from your data each time you ask. Open Memory to review the list, correct anything, and delete what you want it to forget.",
        },
        {
          q: "Can it change my data?",
          a: "Only with your say-so. It can propose adding a transaction, editing one, deleting one, creating a category or goal, or adding to your wishlist — but it can never write on its own. Each proposal appears as a card showing every field of the exact change, and nothing happens until you press Confirm. The description on the card is generated from the change itself, not written by the assistant, so it always matches what will be saved. Proposals expire after 30 minutes.",
        },
        {
          q: "Are my conversations saved?",
          a: "Yes — every conversation is stored to your account, so you can reopen it later or pick it up on your phone. Delete any conversation from the history list.",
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
        "Um chat de IA que lê os seus próprios dados do Arcula e responde sobre seu dinheiro em linguagem simples.",
      summary: "Um chat de IA que lê seus dados e responde em linguagem simples.",
      keyActions: [
        "Faça uma pergunta em linguagem natural sobre suas finanças.",
        "Toque numa pergunta sugerida para começar rápido.",
        "Continue a conversa — ele mantém o contexto do fio.",
        "Peça um resumo de um mês, de uma categoria ou do seu gasto geral.",
        "Reabra uma conversa antiga pelo histórico, ou comece uma nova.",
        "Conte algo para ele lembrar — um objetivo, um limite — e ele retoma isso depois.",
        "Peça para adicionar, alterar ou excluir algo e ele vai propor a ação exata para você aprovar.",
      ],
      tips: [
        "Seja específico — cite um mês ou categoria para uma resposta mais precisa.",
        "Abra a Memória para ver tudo o que ele lembra sobre você e apagar o que preferir que ele esqueça.",
        "Leia o cartão inteiro antes de aprovar uma alteração — ele mostra cada campo do que será gravado.",
      ],
      faqs: [
        {
          q: "O que ele pode responder?",
          a: "Coisas baseadas nos seus dados: quanto você gastou numa categoria, o saldo do mês, suas maiores despesas, como um mês se compara ao anterior. Experimente “Quanto gastei com alimentação este mês?” ou “Quais foram meus maiores gastos?”.",
        },
        {
          q: "Ele vê meus dados?",
          a: "Sim — ele lê suas transações, orçamentos e metas para responder, mas só os seus. Ele não busca saldos bancários ao vivo nem nada que você não tenha registrado no Arcula.",
        },
        {
          q: "O que ele lembra entre as conversas?",
          a: "Coisas duradouras que você conta sobre si — objetivos, preferências e limites, como “juntando dinheiro para uma viagem em dezembro”. Valores nunca são memorizados; esses são lidos dos seus dados a cada pergunta. Abra a Memória para revisar a lista, corrigir algo e apagar o que quiser que ele esqueça.",
        },
        {
          q: "Ele pode alterar meus dados?",
          a: "Só com a sua autorização. Ele pode propor adicionar uma transação, editar uma, excluir uma, criar uma categoria ou um objetivo, ou adicionar algo à lista de desejos — mas nunca grava sozinho. Cada proposta aparece como um cartão mostrando cada campo da alteração exata, e nada acontece até você tocar em Confirmar. A descrição do cartão é gerada a partir da própria alteração, não escrita pelo assistente, então ela sempre corresponde ao que será salvo. As propostas expiram em 30 minutos.",
        },
        {
          q: "Minhas conversas ficam salvas?",
          a: "Sim — toda conversa fica guardada na sua conta, então você pode reabri-la depois ou continuar pelo celular. Apague qualquer conversa pelo histórico.",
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
        "Every AI read of your money in one place: this month’s tips, health score, spending alerts and cash-flow forecast, plus a review of your last 6 months — what happened, where it’s heading, what to optimize and what to avoid.",
      summary: "Every AI read of your money: tips, health score, alerts and a 6-month review.",
      keyActions: [
        "Pick the month to review — the AI looks at it plus the 5 months before it.",
        "Press “Generate all 5” at the top to build every card and the 6-month review at once, or a card’s own button to generate just that one. Once some exist, the top button generates only what is missing; “Refresh all” builds them again.",
        "Under “Last 6 months”, hit “Generate review” to build the long-range analysis on its own.",
        "Read the four sections: what happened, where it’s heading, what to optimize, what to avoid.",
        "Regenerate after recording new transactions to refresh the picture.",
      ],
      tips: [
        "The more months of data you record, the sharper the trends and estimates get.",
        "Savings estimates are grounded in your own history — e.g. returning to an earlier month’s level.",
      ],
      faqs: [
        {
          q: "Where do the numbers come from?",
          a: "Only from what you’ve recorded in Arcula. Category trends, savings rates and installment shares are computed from your data, and the AI writes the review around them.",
        },
        {
          q: "Is this financial advice?",
          a: "No — it’s an informational review of your own spending patterns. It never recommends financial products or investments.",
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
        "Toda leitura da IA sobre o seu dinheiro num só lugar: dicas, nota de saúde financeira, alertas de gastos e previsão de fluxo deste mês, mais uma análise dos últimos 6 meses — o que aconteceu, para onde está indo, o que otimizar e o que evitar.",
      summary: "Toda leitura da IA sobre seu dinheiro: dicas, nota, alertas e os últimos 6 meses.",
      keyActions: [
        "Escolha o mês da análise — a IA olha para ele e os 5 meses anteriores.",
        "Toque em “Gerar as 5 análises”, no topo, para gerar todos os cartões e a análise de 6 meses de uma vez, ou no botão de um cartão para gerar só ele. Depois que algumas existem, o botão do topo gera só o que falta; “Atualizar tudo” gera tudo de novo.",
        "Em “Últimos 6 meses”, toque em “Gerar análise” para gerar só a análise de longo prazo.",
        "Leia as quatro seções: o que aconteceu, para onde está indo, o que otimizar, o que evitar.",
        "Gere novamente depois de registrar novas transações para atualizar o retrato.",
      ],
      tips: [
        "Quanto mais meses de dados você registrar, mais precisas ficam as tendências e estimativas.",
        "As estimativas de economia são baseadas no seu próprio histórico — por exemplo, voltar ao nível de um mês anterior.",
      ],
      faqs: [
        {
          q: "De onde vêm os números?",
          a: "Somente do que você registrou no Arcula. Tendências por categoria, taxa de poupança e parcela do gasto comprometido são calculadas dos seus dados, e a IA escreve a análise em cima delas.",
        },
        {
          q: "Isso é aconselhamento financeiro?",
          a: "Não — é uma análise informativa dos seus próprios padrões de gasto. Ela nunca recomenda produtos financeiros ou investimentos.",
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
        "Manage your profile and your data: display name, currency, Google Drive sync, exporting everything, and deleting your account.",
      summary: "Your profile and your data: name, currency, Drive sync, export and deletion.",
      keyActions: [
        "Update your display name.",
        "Choose your currency (BRL, USD, EUR or GBP). It changes only how amounts look; nothing is converted.",
        "Connect Google Drive to keep one spreadsheet per month of transactions there, updated automatically or when you press Sync now.",
        "Export all your data as a JSON file.",
        "Delete your account — permanent, and asks you to type DELETE to confirm.",
      ],
      tips: [
        "Export your data before deleting if you want to keep a copy.",
        "Signed-in devices lists every device on your account; sign out any you don’t recognize.",
      ],
      faqs: [
        {
          q: "Who can manage users and invites?",
          a: "Only an admin of this app. An admin sees a Users section in Settings, where they invite people, make password reset links, disable or delete accounts, and choose whether sign-up needs an invite.",
        },
        {
          q: "What does deleting my account do?",
          a: "It permanently removes your profile and all your financial data, and signs you out. It can’t be undone, so you’re asked to type DELETE to confirm — the Export my data first button in the same window keeps a copy.",
        },
        {
          q: "What does the Google Drive sync do?",
          a: "It makes an “Arcula” folder in your Drive with one spreadsheet per month, holding that month’s transactions. With automatic sync on, a change shows up in the sheet about 10 minutes later. The sync only goes one way: Arcula rewrites the sheets, so edits you make in them are lost.",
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
        "Gerencie seu perfil e seus dados: nome de exibição, moeda, sincronização com o Google Drive, exportar tudo e excluir sua conta.",
      summary: "Seu perfil e seus dados: nome, moeda, Google Drive, exportação e exclusão.",
      keyActions: [
        "Atualize seu nome de exibição.",
        "Escolha sua moeda (BRL, USD, EUR ou GBP). Ela muda só como os valores aparecem; nada é convertido.",
        "Conecte o Google Drive para manter lá uma planilha por mês de transações, atualizada automaticamente ou quando você toca em Sincronizar agora.",
        "Exporte todos os seus dados como um arquivo JSON.",
        "Exclua sua conta — permanente, e pede que você digite EXCLUIR para confirmar.",
      ],
      tips: [
        "Exporte seus dados antes de excluir se quiser guardar uma cópia.",
        "Dispositivos conectados lista todos os dispositivos da sua conta; desconecte os que você não reconhecer.",
      ],
      faqs: [
        {
          q: "Quem pode gerenciar usuários e convites?",
          a: "Só um administrador deste app. O administrador vê a seção Usuários em Configurações, onde convida pessoas, gera links de redefinição de senha, desativa ou exclui contas e escolhe se o cadastro precisa de convite.",
        },
        {
          q: "O que acontece ao excluir minha conta?",
          a: "Remove permanentemente seu perfil e todos os seus dados financeiros, e encerra sua sessão. Não dá para desfazer, por isso você precisa digitar EXCLUIR para confirmar — o botão Exportar meus dados antes, na mesma janela, guarda uma cópia.",
        },
        {
          q: "O que a sincronização com o Google Drive faz?",
          a: "Cria uma pasta “Arcula” no seu Drive com uma planilha por mês, com as transações daquele mês. Com a sincronização automática ativada, uma mudança aparece na planilha cerca de 10 minutos depois. A sincronização vai só em um sentido: o Arcula reescreve as planilhas, então edições feitas nelas se perdem.",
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
