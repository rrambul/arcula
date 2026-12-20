import type { Ionicons } from "@expo/vector-icons";
import type { Href } from "expo-router";
import type { Locale } from "./i18n";

/** Bilingual copy for one feature guide (authored as data, like the changelog). */
export interface GuideContent {
  title: string;
  /** One or two sentences: what this screen is and why it matters. */
  purpose: string;
  /** 3–5 "how to" bullets. */
  keyActions: string[];
  /** Optional power tip. */
  tip?: string;
  /** Optional common question. */
  faq?: { q: string; a: string };
}

export interface GuideEntry {
  /** Stable feature key. */
  id: string;
  /** Ionicons glyph matching the feature. */
  icon: keyof typeof Ionicons.glyphMap;
  /** Screen this guide describes. */
  route: Href;
  /** Hub grouping. */
  section: "overview" | "money" | "plan" | "setup";
  /** Pre-filled assistant question, deep-linked from the guide. */
  askSeed: string;
  en: GuideContent;
  pt: GuideContent;
}

/** Picks the locale-appropriate content for a guide. */
export function guideContent(entry: GuideEntry, locale: Locale): GuideContent {
  return locale === "pt" ? entry.pt : entry.en;
}

/** The mobile guide registry — read by the Learn hub and each screen's "?" button. */
export const GUIDES: GuideEntry[] = [
  {
    id: "dashboard",
    icon: "pie-chart",
    route: "/(app)",
    section: "overview",
    askSeed: "How am I doing this month?",
    en: {
      title: "Dashboard",
      purpose:
        "Your month at a glance: balance, income vs. expenses, budgets, investments and AI highlights.",
      keyActions: [
        "Switch months with the selector at the top.",
        "Tap a card to jump into that area.",
        "Pull down to refresh your numbers.",
      ],
      tip: "The balance badge compares this month to last so you can spot a trend fast.",
    },
    pt: {
      title: "Painel",
      purpose:
        "Seu mês de relance: saldo, receitas vs. despesas, orçamentos, investimentos e destaques da IA.",
      keyActions: [
        "Troque de mês no seletor no topo.",
        "Toque em um cartão para ir àquela área.",
        "Puxe para baixo para atualizar os números.",
      ],
      tip: "O selo de saldo compara este mês com o anterior para você ver a tendência.",
    },
  },
  {
    id: "transactions",
    icon: "swap-vertical",
    route: "/(app)/transactions",
    section: "money",
    askSeed: "What are my biggest expenses this month?",
    en: {
      title: "Transactions",
      purpose:
        "Your monthly ledger of income and expenses — everything else in Arcula is built from what you record here.",
      keyActions: [
        "Tap the + button to add income or an expense.",
        "Pick a category and set the status: planned, paid or received.",
        "Use the tabs and search to filter quickly.",
        "Make a transaction recurring to repeat it each month.",
      ],
      tip: "Add upcoming bills as “planned” before they're due to plan ahead.",
      faq: {
        q: "What does planned vs. paid mean?",
        a: "Planned is money you expect to move but haven't yet; paid/received marks it done. Your balance counts what's realized.",
      },
    },
    pt: {
      title: "Transações",
      purpose:
        "Seu registro mensal de receitas e despesas — todo o resto do Arcula parte do que você anota aqui.",
      keyActions: [
        "Toque no + para adicionar receita ou despesa.",
        "Escolha uma categoria e o status: planejada, paga ou recebida.",
        "Use as abas e a busca para filtrar rápido.",
        "Marque como recorrente para repetir todo mês.",
      ],
      tip: "Adicione contas futuras como “planejadas” antes do vencimento.",
      faq: {
        q: "O que significa planejada vs. paga?",
        a: "Planejada é o dinheiro que você espera movimentar; paga/recebida marca como concluída. O saldo conta o que foi realizado.",
      },
    },
  },
  {
    id: "credit-cards",
    icon: "card",
    route: "/credit-cards",
    section: "money",
    askSeed: "How much am I spending on credit cards?",
    en: {
      title: "Credit cards",
      purpose: "Register your cards so installments and card spending stay organized.",
      keyActions: [
        "Add a card with its limit, closing day and due day.",
        "Tap a card to edit or remove it.",
      ],
      tip: "Closing day is when the bill closes; due day is when you pay it.",
    },
    pt: {
      title: "Cartões de crédito",
      purpose: "Cadastre seus cartões para manter parcelas e gastos organizados.",
      keyActions: [
        "Adicione um cartão com limite, dia de fechamento e vencimento.",
        "Toque em um cartão para editar ou remover.",
      ],
      tip: "Fechamento é quando a fatura fecha; vencimento é quando você paga.",
    },
  },
  {
    id: "installments",
    icon: "calendar",
    route: "/installments",
    section: "money",
    askSeed: "What installments do I still owe?",
    en: {
      title: "Installments",
      purpose: "Track purchases split across months and see what's paid and what's left.",
      keyActions: [
        "Add a purchase, its total and the number of installments.",
        "Arcula creates one transaction per month automatically.",
        "Filter by active or completed.",
      ],
      tip: "Link an installment to a card to keep card spending accurate.",
    },
    pt: {
      title: "Parcelamentos",
      purpose: "Acompanhe compras divididas em meses e veja o que já pagou e o que falta.",
      keyActions: [
        "Adicione a compra, o total e o número de parcelas.",
        "O Arcula cria uma transação por mês automaticamente.",
        "Filtre por ativos ou concluídos.",
      ],
      tip: "Vincule um parcelamento a um cartão para manter os gastos certos.",
    },
  },
  {
    id: "budgets",
    icon: "wallet",
    route: "/budgets",
    section: "plan",
    askSeed: "How am I doing against my budgets?",
    en: {
      title: "Budgets",
      purpose: "Set monthly targets and group categories to keep spending on track.",
      keyActions: [
        "Create a budget with a name, color and monthly target.",
        "Assign categories so spending counts toward it.",
        "Watch the progress bar fill through the month.",
      ],
      tip: "Try AI budget suggestions to get targets based on your history.",
    },
    pt: {
      title: "Orçamentos",
      purpose: "Defina metas mensais e agrupe categorias para controlar os gastos.",
      keyActions: [
        "Crie um orçamento com nome, cor e meta mensal.",
        "Atribua categorias para que os gastos contem nele.",
        "Veja a barra de progresso encher ao longo do mês.",
      ],
      tip: "Use as sugestões de IA para metas baseadas no seu histórico.",
    },
  },
  {
    id: "funds",
    icon: "flag",
    route: "/(app)/funds",
    section: "plan",
    askSeed: "Am I on track for my goals?",
    en: {
      title: "Goals",
      purpose: "Save toward a target with deadlines and contribution tracking.",
      keyActions: [
        "Create a goal with a target amount and optional deadline.",
        "Add contributions as you save.",
        "Track progress toward the goal.",
      ],
      tip: "Set a deadline to see how many days are left to reach your goal.",
    },
    pt: {
      title: "Metas",
      purpose: "Junte dinheiro para um objetivo com prazos e acompanhamento de aportes.",
      keyActions: [
        "Crie uma meta com valor-alvo e prazo opcional.",
        "Adicione aportes conforme guarda.",
        "Acompanhe o progresso rumo à meta.",
      ],
      tip: "Defina um prazo para ver quantos dias faltam para alcançar a meta.",
    },
  },
  {
    id: "investments",
    icon: "trending-up",
    route: "/(app)/investments",
    section: "plan",
    askSeed: "How is my portfolio doing?",
    en: {
      title: "Investments",
      purpose: "Track your portfolio, returns and projected CDI yield.",
      keyActions: [
        "Add a position with its type and amount.",
        "Record movements: contributions, withdrawals and dividends.",
        "Update the current value to track returns.",
      ],
      tip: "Mark a position to market to see return % and XIRR.",
    },
    pt: {
      title: "Investimentos",
      purpose: "Acompanhe sua carteira, rendimentos e projeção de CDI.",
      keyActions: [
        "Adicione uma posição com tipo e valor.",
        "Registre movimentos: aportes, resgates e proventos.",
        "Atualize o valor atual para acompanhar o rendimento.",
      ],
      tip: "Marque a mercado para ver o rendimento % e o XIRR.",
    },
  },
  {
    id: "wishlist",
    icon: "heart",
    route: "/wishlist",
    section: "plan",
    askSeed: "What's on my wishlist?",
    en: {
      title: "Wishlist",
      purpose: "Plan future purchases and prioritize what you want to buy.",
      keyActions: [
        "Add an item with a price and planned date.",
        "Mark it short-term or long-term.",
        "Tick it off once purchased.",
      ],
    },
    pt: {
      title: "Lista de desejos",
      purpose: "Planeje compras futuras e priorize o que quer comprar.",
      keyActions: [
        "Adicione um item com preço e data planejada.",
        "Marque como curto ou longo prazo.",
        "Marque como comprado quando adquirir.",
      ],
    },
  },
  {
    id: "categories",
    icon: "pricetags",
    route: "/categories",
    section: "setup",
    askSeed: "How should I organize my categories?",
    en: {
      title: "Categories",
      purpose: "Organize income and expenses into labeled, colored buckets.",
      keyActions: [
        "Create a category, choose its type, icon and color.",
        "Edit or delete categories anytime.",
      ],
      tip: "Keep categories broad — a handful is easier to manage than dozens.",
    },
    pt: {
      title: "Categorias",
      purpose: "Organize receitas e despesas em grupos rotulados e coloridos.",
      keyActions: [
        "Crie uma categoria e escolha tipo, ícone e cor.",
        "Edite ou exclua categorias quando quiser.",
      ],
      tip: "Mantenha categorias amplas — poucas são mais fáceis de gerir que dezenas.",
    },
  },
  {
    id: "assistant",
    icon: "chatbubbles",
    route: "/chat",
    section: "overview",
    askSeed: "What can you help me with?",
    en: {
      title: "Assistant",
      purpose: "Ask Arcula questions about your finances in plain language.",
      keyActions: ["Type a question and tap send.", "Tap a suggestion to get started."],
      tip: "Try “What are my biggest expenses this year?”",
    },
    pt: {
      title: "Assistente",
      purpose: "Pergunte à Arcula sobre suas finanças em linguagem natural.",
      keyActions: ["Digite uma pergunta e toque em enviar.", "Toque em uma sugestão para começar."],
      tip: "Tente “Quais foram meus maiores gastos este ano?”",
    },
  },
];

/** Looks up a guide by feature key. */
export function getGuide(id: string): GuideEntry | undefined {
  return GUIDES.find((g) => g.id === id);
}
