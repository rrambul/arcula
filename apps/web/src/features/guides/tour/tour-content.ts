/**
 * Coachmark tour definitions. Like GUIDES, content lives here as inline,
 * bilingual data (not in the i18n JSON) — a tour is authored once and the
 * engine picks en/pt by locale. Reserved for the two genuinely spatial flows:
 * Statement Import and Installments. Everything else stays text-guided.
 */

/** One coachmark in a tour. */
export interface TourStep {
  /**
   * data-tour key the engine resolves to a live element. When absent, the step
   * renders as a centered, un-anchored card (intro/outro/concept steps, and the
   * graceful fallback when an anchored node isn't on the page).
   */
  anchor?: string;
  title: string;
  body: string;
  /** Preferred side of the anchor; "auto" (default) is below, flipping above. */
  placement?: "top" | "bottom" | "left" | "right" | "auto";
}

/** A full tour: an id plus its bilingual step lists. */
export interface TourDefinition {
  id: string;
  en: { steps: TourStep[] };
  pt: { steps: TourStep[] };
}

export const TOURS: Record<string, TourDefinition> = {
  import: {
    id: "import",
    en: {
      steps: [
        {
          anchor: "import-upload",
          title: "Pick your statement",
          body: "Start here: drag a CSV export from your bank or card onto this box, or click to choose it. Nothing is saved yet — we just read the file so you can review it.",
          placement: "bottom",
        },
        {
          anchor: "import-target",
          title: "Tie it to a card (optional)",
          body: "If this statement is from a credit card, point it at an existing card or create a new one, so the rows land on the right invoice.",
          placement: "bottom",
        },
        {
          anchor: "import-analyze",
          title: "Analyze, then review",
          body: "The AI reads each line of the file, suggests a category for it and flags likely duplicates. The review step comes next: confirm or discard each line, set its category and type, and only then import. Nothing touches your data before that.",
          placement: "top",
        },
      ],
    },
    pt: {
      steps: [
        {
          anchor: "import-upload",
          title: "Escolha seu extrato",
          body: "Comece aqui: arraste para esta caixa um CSV exportado do seu banco ou cartão, ou clique para escolher. Nada é salvo ainda — só lemos o arquivo para você revisar.",
          placement: "bottom",
        },
        {
          anchor: "import-target",
          title: "Vincule a um cartão (opcional)",
          body: "Se este extrato for de um cartão de crédito, aponte para um cartão existente ou crie um novo, para que as linhas caiam na fatura certa.",
          placement: "bottom",
        },
        {
          anchor: "import-analyze",
          title: "Analise e revise",
          body: "A IA lê cada linha do arquivo, sugere uma categoria para ela e marca prováveis duplicatas. Em seguida vem a revisão: confirme ou descarte cada linha, defina categoria e tipo, e só então importe. Nada entra nos seus dados antes disso.",
          placement: "top",
        },
      ],
    },
  },

  installments: {
    id: "installments",
    en: {
      steps: [
        {
          anchor: "installments-new",
          title: "Add an installment purchase",
          body: "Record a purchase split across months once. Set the total, the number of installments and the first date — Arcula does the rest.",
          placement: "bottom",
        },
        {
          anchor: "installments-view",
          title: "Four ways to look at it",
          body: "Table compares purchases side by side, Details shows each one as a card, Timeline lays them out month by month, and Month lists everything due in a given month, by card.",
          placement: "bottom",
        },
        {
          anchor: "installments-card",
          title: "How a purchase fans out",
          body: "Each purchase fans into one monthly child transaction per installment. Its progress, next payment and what is left live right here — open the “⋯” menu to manage its installments.",
          placement: "auto",
        },
        {
          title: "Where the months show up",
          body: "Each installment appears as a normal transaction in its own month — so it counts toward that month's expenses, your budgets and the dashboard, without you re-entering anything.",
        },
      ],
    },
    pt: {
      steps: [
        {
          anchor: "installments-new",
          title: "Adicione uma compra parcelada",
          body: "Registre de uma vez uma compra dividida em meses. Informe o total, o número de parcelas e a primeira data — o Arcula faz o resto.",
          placement: "bottom",
        },
        {
          anchor: "installments-view",
          title: "Quatro formas de ver",
          body: "Tabela compara as compras lado a lado, Detalhes mostra cada uma como um card, Linha do tempo distribui as compras mês a mês e Mês lista tudo que vence em um determinado mês, por cartão.",
          placement: "bottom",
        },
        {
          anchor: "installments-card",
          title: "Como uma parcela se distribui",
          body: "Cada compra se distribui em uma transação filha por parcela ao mês. O progresso, a próxima parcela e o que falta ficam bem aqui — abra o menu “⋯” para gerenciar as parcelas.",
          placement: "auto",
        },
        {
          title: "Onde os meses aparecem",
          body: "Cada parcela aparece como uma transação normal no seu próprio mês — então ela conta nas despesas daquele mês, nos seus orçamentos e no painel, sem você relançar nada.",
        },
      ],
    },
  },
};
