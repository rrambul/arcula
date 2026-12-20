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

/**
 * In-app changelog, newest first. Whenever you ship user-facing changes, bump
 * the version in apps/web/package.json and prepend a matching entry here.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.29.0-beta.1",
    date: "2026-12-14",
    items: [
      {
        type: "added",
        en: "Wishlist items have a payment method (Pix, credit card, debit card, boleto or cash) and a number of installments. The item shows how it will be paid and what each installment costs.",
        pt: "Os itens da lista de desejos têm forma de pagamento (Pix, cartão de crédito, cartão de débito, boleto ou dinheiro) e número de parcelas. O item mostra como será pago e o valor de cada parcela.",
      },
    ],
  },
  {
    version: "0.20.0-beta.1",
    date: "2026-11-08",
    items: [
      {
        type: "added",
        en: "Investments shows how much you will have invested by the end of the selected month, planned investments and aportes included.",
        pt: "Investimentos mostra quanto você terá investido até o fim do mês selecionado, contando investimentos e aportes planejados.",
      },
    ],
  },
  {
    version: "0.16.0-beta.1",
    date: "2026-11-03",
    items: [
      {
        type: "improved",
        en: "Pages load faster: charts and analytics load after the page instead of before it, and each page downloads only the code it uses (the dashboard's first download is about 40% smaller).",
        pt: "As páginas carregam mais rápido: gráficos e analytics carregam depois da página, não antes, e cada página baixa só o código que usa (o primeiro download do painel ficou cerca de 40% menor).",
      },
      {
        type: "improved",
        en: "The dashboard asks for all its cards at once instead of waiting for the month summary first, and the server answers the trend and income commitment with fewer database queries and starts all the allowance queries at once.",
        pt: "O painel pede todos os cartões de uma vez, sem esperar o resumo do mês primeiro, e o servidor responde a tendência e o comprometimento da renda com menos consultas ao banco e faz as consultas do quanto ainda pode gastar todas de uma vez.",
      },
      {
        type: "improved",
        en: "Signing in is checked on the server without a call to the login service on every page and request.",
        pt: "O login é conferido no servidor sem uma chamada ao serviço de login a cada página e requisição.",
      },
    ],
  },
  {
    version: "0.15.1-beta.1",
    date: "2026-11-02",
    items: [
      {
        type: "fixed",
        en: "Editing a category after a cold start loads it first (with a spinner, retry and not-found state) instead of opening a blank form that could overwrite it.",
        pt: "Editar uma categoria logo após abrir o app carrega ela primeiro (com spinner, tentar de novo e estado de não encontrada) em vez de abrir um formulário em branco que poderia sobrescrevê-la.",
      },
      {
        type: "fixed",
        en: "The new-installment preview and the installment detail show the right dates for the 29th to the 31st and for the 1st in Brazil's timezone.",
        pt: "A prévia do novo parcelamento e o detalhe do parcelamento mostram as datas certas para os dias 29 a 31 e para o dia 1º no fuso do Brasil.",
      },
      {
        type: "fixed",
        en: "When a quick action fails (deleting a row, marking something paid or purchased, saving edited amounts, applying a budget tip), the app now says so instead of failing silently.",
        pt: "Quando uma ação rápida falha (excluir uma linha, marcar algo como pago ou comprado, salvar valores editados, aplicar uma dica de orçamento), o app agora avisa em vez de falhar em silêncio.",
      },
      {
        type: "fixed",
        en: "A new transaction, contribution or movement started after 9 pm defaults to today, not tomorrow.",
        pt: "Uma nova transação, aporte ou movimentação iniciada depois das 21h vem com a data de hoje, não de amanhã.",
      },
      {
        type: "fixed",
        en: "When a total doesn't split evenly, the new-installment preview shows the last installment's amount, matching the installments that get created.",
        pt: "Quando o total não divide igualmente, a prévia do novo parcelamento mostra o valor da última parcela, igual às parcelas que serão criadas.",
      },
      {
        type: "fixed",
        en: "The Feature tips toggle in Settings and the Change password messages now follow the app language.",
        pt: "A opção Dicas de recursos em Ajustes e as mensagens de Alterar senha agora seguem o idioma do app.",
      },
      {
        type: "fixed",
        en: "A tag typed twice on a transaction is saved once.",
        pt: "Uma tag digitada duas vezes numa transação é salva uma vez só.",
      },
    ],
  },
  {
    version: "0.13.1-beta.1",
    date: "2026-10-29",
    items: [
      {
        type: "fixed",
        en: 'Editing an investment, goal, card, wishlist item or budget now waits for it to load, so saving can no longer blank it, and an installment purchase no longer shows "not found" while it loads.',
        pt: 'Editar um investimento, cofrinho, cartão, item da lista de desejos ou orçamento agora espera ele carregar, então salvar não apaga mais os dados, e um parcelamento não mostra mais "não encontrado" enquanto carrega.',
      },
      {
        type: "fixed",
        en: 'A date that doesn\'t exist, like 2026-13-45, now shows "Enter a valid date" instead of an error or nothing at all, and valid dates are no longer flagged as wrong in timezones ahead of UTC.',
        pt: 'Uma data que não existe, como 2026-13-45, agora mostra "Informe uma data válida" em vez de um erro ou de nada, e datas válidas não são mais marcadas como erradas em fusos horários à frente do UTC.',
      },
      {
        type: "fixed",
        en: "Amounts like 1.500 or 1.234,56 are read correctly in every form, contribution and movement, not just in new transactions.",
        pt: "Valores como 1.500 ou 1.234,56 agora são lidos corretamente em todos os formulários, aportes e movimentações, não só em novas transações.",
      },
    ],
  },
  {
    version: "0.12.0-beta.1",
    date: "2026-10-26",
    items: [
      {
        type: "improved",
        en: "The new-transaction screen is now in Portuguese too.",
        pt: "A tela de nova transação agora também está em português.",
      },
      {
        type: "fixed",
        en: "Editing a transaction now waits for it to load, so saving can no longer blank it. Switching a recurring transaction to one-time now stops it repeating, and older recurring transactions stay in their series when you edit them.",
        pt: "Editar uma transação agora espera ela carregar, então salvar não apaga mais os dados. Mudar uma transação recorrente para única faz ela parar de se repetir, e transações recorrentes antigas continuam na série quando você edita.",
      },
      {
        type: "fixed",
        en: "Amounts like 1.234,56 are read correctly, and a scanned receipt's category is used only when it matches expense or income.",
        pt: "Valores como 1.234,56 agora são lidos corretamente, e a categoria do recibo escaneado só é usada quando combina com despesa ou receita.",
      },
      {
        type: "fixed",
        en: 'The planned vs realized bar now compares against the month\'s full plan, and "Invested" includes aportes into investments you already have.',
        pt: 'A barra de planejado x realizado agora compara com o plano completo do mês, e "Investido" inclui aportes em investimentos que você já tem.',
      },
      {
        type: "fixed",
        en: 'Investment and goal budgets show "to go" and "Target reached" instead of "left" and "over budget", and count only money that actually moved.',
        pt: 'Orçamentos de investimentos e cofrinhos mostram "Faltam" e "Meta atingida" em vez de "Resta" e "acima do orçamento", e contam só o dinheiro que de fato saiu.',
      },
      {
        type: "fixed",
        en: 'An installment of a purchase you are only planning can no longer be marked paid, and the installments "Monthly avg." tile is now "Per month".',
        pt: 'Uma parcela de uma compra que você ainda só está planejando não pode mais ser marcada como paga, e o card "Média mensal" dos parcelamentos agora se chama "Por mês".',
      },
    ],
  },
  {
    version: "0.11.2-beta.1",
    date: "2026-10-24",
    items: [
      {
        type: "fixed",
        en: 'Marking a card bill as paid works again when the bill has many charges. A bill with more than ten charges failed with "Too Many Requests" because each charge was sent separately, and now the whole bill is saved in one step.',
        pt: 'Marcar a fatura de um cartão como paga voltou a funcionar quando a fatura tem muitas compras. Uma fatura com mais de dez compras falhava com "Too Many Requests" porque cada compra era enviada separadamente, e agora a fatura inteira é salva de uma vez.',
      },
    ],
  },
  {
    version: "0.10.0-beta.1",
    date: "2026-10-09",
    items: [
      {
        type: "added",
        en: 'An investments budget can now be a share of your income ("20% of income") and carry a stretch goal — the extra you\'d invest when the month has slack.',
        pt: 'Um orçamento de investimentos agora pode ser uma fatia da sua renda ("20% da renda") e ter uma meta estendida — o extra que você investiria quando o mês tiver folga.',
      },
      {
        type: "improved",
        en: "Your sign-in session is now kept in the device's secure keychain instead of regular app storage, so it stays on the phone and out of reach of other apps.",
        pt: "Sua sessão agora fica guardada no cofre seguro do aparelho (keychain) em vez do armazenamento comum do app, então ela fica só no celular e fora do alcance de outros apps.",
      },
      {
        type: "fixed",
        en: "The password reset link from the email now opens the app and lets you set a new password. Before, tapping it opened the app but nothing happened.",
        pt: "O link de redefinição de senha do e-mail agora abre o app e deixa você definir uma nova senha. Antes, tocar nele abria o app mas nada acontecia.",
      },
      {
        type: "improved",
        en: "On Android, the app's data is no longer included in device backups, so a backup can't carry your session to another phone.",
        pt: "No Android, os dados do app não entram mais nos backups do aparelho, então um backup não leva sua sessão para outro celular.",
      },
    ],
  },
  {
    version: "0.7.0-beta.1",
    date: "2026-09-10",
    items: [
      {
        type: "added",
        en: 'You can now plan an installment purchase before you make it. Answer "Just planning" when adding one and the parcelas are created just like a real purchase, so your months show what it would actually cost — without pretending you\'ve paid anything. Confirm it from the purchase screen once you buy.',
        pt: 'Agora dá para planejar uma compra parcelada antes de fazer. Responda "Só planejando" ao adicionar e as parcelas são criadas como as de uma compra de verdade, então os meses mostram quanto ela custaria de fato — sem fingir que você pagou algo. Confirme na tela da compra quando comprar.',
      },
      {
        type: "added",
        en: "Paid off an installment plan early? The purchase screen can now drop all of its unpaid parcelas at once, and the purchase's total and length follow.",
        pt: "Quitou um parcelamento antes? A tela da compra agora remove todas as parcelas não pagas de uma vez, e o total e a quantidade da compra acompanham.",
      },
    ],
  },
  {
    version: "0.2.52-beta.14",
    date: "2026-07-31",
    items: [
      {
        type: "fixed",
        en: "Asking the assistant for several changes at once ended with “now I'll propose all of them:” and nothing to confirm, however many times you authorized it. It ran out of room mid-answer exactly as it started queueing the changes; it now has the space to propose a whole batch in one go, and if a request is still too big it says so and asks you to split it instead of leaving you waiting.",
        pt: "Pedir várias alterações de uma vez ao assistente terminava em “agora vou propor todas:” e nada para confirmar, por mais vezes que você autorizasse. Ele ficava sem espaço no meio da resposta justamente quando começava a enfileirar as alterações; agora cabe um lote inteiro de propostas de uma vez e, se o pedido ainda for grande demais, ele avisa e pede para dividir em vez de deixar você esperando.",
      },
    ],
  },
  {
    version: "0.2.52-beta.13",
    date: "2026-07-31",
    items: [
      {
        type: "added",
        en: "Arcula can now change your data — but only with your approval. Ask it to record an expense, fix an amount, delete a transaction, create a category or goal, or add to your wishlist, and it proposes the exact action as a card showing every field. Nothing is saved until you tap Confirm.",
        pt: "A Arcula agora pode alterar seus dados — mas só com a sua aprovação. Peça para registrar uma despesa, corrigir um valor, excluir uma transação, criar uma categoria ou objetivo, ou adicionar à lista de desejos, e ela propõe a ação exata num cartão que mostra cada campo. Nada é salvo até você tocar em Confirmar.",
      },
    ],
  },
  {
    version: "0.2.52-beta.12",
    date: "2026-07-31",
    items: [
      {
        type: "added",
        en: "Give an investment a target value. Set where you want the position to get to and its card shows a progress bar comparing today's value against that target, with how much is still missing — or a “target reached” note once you get there. Only money actually invested counts: planned positions and planned aportes don't move the bar.",
        pt: "Defina um valor alvo para um investimento. Diga onde você quer que a posição chegue e o card passa a mostrar uma barra de progresso comparando o valor de hoje com esse alvo, com quanto ainda falta — ou um aviso de “alvo atingido” quando você chegar lá. Só conta o dinheiro de fato investido: posições planejadas e aportes planejados não mexem na barra.",
      },
    ],
  },
  {
    version: "0.2.52-beta.11",
    date: "2026-07-31",
    items: [
      {
        type: "added",
        en: "See a category's whole history. Pick a category in the Transactions filter bar and hit “See all months” for every transaction you have ever recorded in it — grouped by month, with a subtotal per month and a running total.",
        pt: "Veja o histórico completo de uma categoria. Escolha uma categoria na barra de filtros de Transações e toque em “Ver todos os meses” para ver todas as transações que você já registrou nela — agrupadas por mês, com subtotal de cada mês e o total acumulado.",
      },
      {
        type: "fixed",
        en: "Viewing the projection or the trend on the 29th, 30th or 31st skipped every shorter month and showed the next one twice — the skipped month's numbers never appeared. Every month in the horizon now shows up exactly once, with its own figures.",
        pt: "Ver a projeção ou a tendência nos dias 29, 30 ou 31 pulava todo mês mais curto e mostrava o seguinte duas vezes — os números do mês pulado nunca apareciam. Agora cada mês do horizonte aparece uma única vez, com os próprios valores.",
      },
      {
        type: "fixed",
        en: "Recurring transactions set to repeat on the 29th, 30th or 31st skipped the months that don't have that day and doubled up on the next one. They now land on the last day of a shorter month and go back to the original day whenever the month allows.",
        pt: "Transações recorrentes marcadas para repetir nos dias 29, 30 ou 31 pulavam os meses que não têm esse dia e duplicavam no seguinte. Agora elas caem no último dia do mês mais curto e voltam para o dia original sempre que o mês permite.",
      },
    ],
  },
  {
    version: "0.2.52-beta.10",
    date: "2026-07-28",
    items: [
      {
        type: "added",
        en: "Arcula now remembers you. Tell it a goal, a preference or a limit and it brings that up in later conversations. Tap Memory in the assistant to see everything it holds and forget anything you want.",
        pt: "A Arcula agora lembra de você. Conte um objetivo, uma preferência ou um limite e ela retoma isso nas próximas conversas. Toque em Memory no assistente para ver tudo o que ela guarda e esquecer o que quiser.",
      },
      {
        type: "added",
        en: "Your conversations are saved and synced with the web app. Tap History in the assistant to reopen a past chat, or New to start fresh.",
        pt: "Suas conversas ficam salvas e sincronizadas com a web. Toque em History no assistente para reabrir uma conversa antiga, ou New para começar do zero.",
      },
    ],
  },
  {
    version: "0.2.52-beta.5",
    date: "2026-07-15",
    items: [
      {
        type: "added",
        en: "Mark installments as paid — on an installment plan's detail screen, tap the check next to a payment to mark it as paid, or undo it if you change your mind.",
        pt: "Marque parcelas como pagas — na tela de detalhes de um parcelamento, toque no check ao lado de um pagamento para marcá-lo como pago, ou desfaça se mudar de ideia.",
      },
    ],
  },
  {
    version: "0.2.49-beta.1",
    date: "2026-07-12",
    items: [
      {
        type: "added",
        en: "Wishlist categories — tag each wishlist item as Essentials, Quality of life, or Luxury to see how your future spending splits across needs and wants.",
        pt: "Categorias na lista de desejos — marque cada item como Essenciais, Qualidade de vida ou Luxo para ver como seus gastos futuros se dividem entre necessidades e desejos.",
      },
    ],
  },
  {
    version: "0.2.40-beta.1",
    date: "2026-06-26",
    items: [
      {
        type: "added",
        en: "Batch-edit amounts — on a goal's contributions or an investment's movements, tap \"Edit amounts\" to change several at once and save them all together.",
        pt: 'Edição em lote de valores — nas contribuições de uma meta ou nos movimentos de um investimento, toque em "Editar valores" para alterar vários de uma vez e salvar todos juntos.',
      },
    ],
  },
  {
    version: "0.2.39-beta.1",
    date: "2026-06-25",
    items: [
      {
        type: "added",
        en: "Pay a card's bill in one go — on Transactions, pick a credit card and mark every unpaid charge on it for the month as paid at once.",
        pt: "Pague a fatura do cartão de uma vez — em Transações, escolha um cartão e marque todas as compras não pagas do mês como pagas de uma só vez.",
      },
    ],
  },
  {
    version: "0.2.38-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "improved",
        en: "Arcula got a prettier face — bigger, cuter expressions with sparkly eyes and rosy cheeks, and a clearer 'thinking' look.",
        pt: "A Arcula ganhou um rosto mais bonito — expressões maiores e mais fofas, com olhos brilhantes e bochechas rosadas, e um jeitinho de 'pensando' mais claro.",
      },
    ],
  },
  {
    version: "0.2.37-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: "Meet Arcula — your assistant now has a face. A friendly gold-coin mascot greets you in the chat and reacts while she thinks. Say hi!",
        pt: "Conheça a Arcula — sua assistente agora tem um rosto. Uma simpática mascote de moeda dourada recebe você no chat e reage enquanto pensa. Dê um oi!",
      },
    ],
  },
  {
    version: "0.2.36-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "improved",
        en: "Polished the help layer: the Learn hub now celebrates once you've explored every guide, a few answers were tightened, and the guides are fully accessible by keyboard and screen reader.",
        pt: "Camada de ajuda refinada: a Central de Aprendizado agora comemora quando você explora todos os guias, algumas respostas ficaram mais enxutas, e os guias são totalmente acessíveis por teclado e leitor de tela.",
      },
    ],
  },
  {
    version: "0.2.35-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: 'Guided tours for the two trickiest flows: Statement Import and Installments now walk you through the screen step by step, pointing at the real controls. They start once on your first visit (switch off under Settings) and you can replay them anytime from the "?" button.',
        pt: 'Tours guiados para os dois fluxos mais complicados: Importar Extrato e Parcelas agora explicam a tela passo a passo, apontando para os controles de verdade. Eles começam uma vez na primeira visita (dá para desativar nas Configurações) e você pode revê-los quando quiser pelo botão "?".',
      },
    ],
  },
  {
    version: "0.2.34-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: "Feature guides now hand off to the AI assistant: each guide suggests a few real questions you can ask, and tapping one opens the assistant with the answer already on its way.",
        pt: "Os guias agora se conectam ao assistente de IA: cada guia sugere algumas perguntas reais que você pode fazer, e ao tocar em uma delas o assistente abre já buscando a resposta.",
      },
    ],
  },
  {
    version: "0.2.33-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: "New Learn hub at /learn collecting every feature guide in one place, reachable from the sidebar and the ⌘K search. Any link can now open a guide in context via ?guide=, and the onboarding finish step points here too.",
        pt: "Nova Central de Aprendizado em /learn reunindo todos os guias em um só lugar, acessível pela barra lateral e pela busca ⌘K. Qualquer link agora pode abrir um guia no contexto via ?guide=, e a última etapa do onboarding também aponta para cá.",
      },
    ],
  },
  {
    version: "0.2.32-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "improved",
        en: 'The "?" help button now gently flags pages whose guide you haven\'t opened yet — a small dot you can switch off under Settings. Plus clearer, teaching empty states on the Categories and Import pages.',
        pt: 'O botão de ajuda "?" agora sinaliza com um pontinho as páginas cujo guia você ainda não abriu — que dá para desativar nas Configurações. Além de estados vazios mais claros e didáticos nas páginas de Categorias e Importar.',
      },
    ],
  },
  {
    version: "0.2.31-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: 'Every page now has a "?" help button that opens a quick guide — what the feature is for, what you can do, a few tips, and common questions. Across the whole app, in English and Portuguese.',
        pt: 'Toda página agora tem um botão de ajuda "?" que abre um guia rápido — para que serve a funcionalidade, o que dá para fazer, algumas dicas e perguntas frequentes. Em todo o app, em português e inglês.',
      },
    ],
  },
  {
    version: "0.2.29-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: "The dashboard's Investments section now shows what percentage of this month's income you put into investments — new positions and aportes combined.",
        pt: "A seção de Investimentos do painel agora mostra qual porcentagem da sua renda do mês você destinou a investimentos — novas posições e aportes somados.",
      },
    ],
  },
  {
    version: "0.2.28-beta.1",
    date: "2026-06-22",
    items: [
      {
        type: "added",
        en: "Your name now shows in the sidebar — your display name (or email) with a quick link to your account settings.",
        pt: "Seu nome agora aparece na barra lateral — seu nome de exibição (ou e-mail) com um atalho para as configurações da conta.",
      },
    ],
  },
  {
    version: "0.2.27-beta.1",
    date: "2026-06-21",
    items: [
      {
        type: "fixed",
        en: "The Wishlist now lays out properly on mobile — item names are no longer cut off and the action buttons stay within the screen, with details and actions stacking on small screens.",
        pt: "A Lista de Desejos agora se ajusta corretamente no celular — os nomes dos itens não ficam mais cortados e os botões de ação permanecem dentro da tela, com detalhes e ações empilhados em telas pequenas.",
      },
      {
        type: "improved",
        en: "The dashboard's Budgets card now spans the full width, giving its breakdown and chart more room to breathe.",
        pt: "O cartão de Orçamentos do painel agora ocupa a largura total, dando mais espaço para o detalhamento e o gráfico.",
      },
    ],
  },
  {
    version: "0.2.26-beta.1",
    date: "2026-06-21",
    items: [
      {
        type: "added",
        en: "Each budget on the dashboard's Budgets card now shows how much is left to spend (or how much you've gone over) — and for savings and goal budgets, how much is still needed to hit the target.",
        pt: "Cada orçamento no cartão de Orçamentos do painel agora mostra quanto ainda dá para gastar (ou quanto você passou) — e, para orçamentos de poupança e metas, quanto falta para atingir o alvo.",
      },
    ],
  },
  {
    version: "0.2.25-beta.1",
    date: "2026-06-20",
    items: [
      {
        type: "added",
        en: "The dashboard's Budgets card now flags when your budget targets add up to more than the month's income — so you can see at a glance when you've planned to spend more than you earn.",
        pt: "O cartão de Orçamentos do painel agora avisa quando suas metas de orçamento somam mais que a renda do mês — então você vê num relance quando planejou gastar mais do que ganha.",
      },
    ],
  },
  {
    version: "0.2.24-beta.1",
    date: "2026-06-19",
    items: [
      {
        type: "added",
        en: 'Update a position\'s current value in one click — a focused "Update value" action on each investment, instead of opening the full edit form to mark it to market.',
        pt: 'Atualize o valor atual de uma posição com um clique — uma ação "Atualizar valor" em cada investimento, em vez de abrir o formulário completo para marcar a mercado.',
      },
      {
        type: "improved",
        en: 'The Investments page is much easier to scan: each position now leads with its return and shows when it was last valued (with an "outdated" flag), you can switch between a cards and a table view, and sort or filter your positions by asset type. Plus quantity × price, clearer empty states, and a heads-up when a withdrawal exceeds the balance.',
        pt: 'A página de Investimentos ficou muito mais fácil de ler: cada posição agora destaca a rentabilidade e mostra quando foi avaliada pela última vez (com um aviso de "desatualizado"), você pode alternar entre visão de cartões e tabela, e ordenar ou filtrar suas posições por tipo de ativo. Além de quantidade × preço, estados vazios mais claros e um aviso quando um resgate excede o saldo.',
      },
    ],
  },
  {
    version: "0.2.23-beta.1",
    date: "2026-06-19",
    items: [
      {
        type: "improved",
        en: 'The 6-month "Income vs Expenses" trend now shows what you put toward investments each month — a bar for active aportes (now counting contributions to existing positions, not just newly-created ones) and a lighter bar for planned investments.',
        pt: 'A tendência de 6 meses "Receitas vs Despesas" agora mostra quanto você destinou a investimentos em cada mês — uma barra para os aportes ativos (agora contando aportes em posições existentes, não só as recém-criadas) e uma barra mais clara para os investimentos planejados.',
      },
    ],
  },
  {
    version: "0.2.21-beta.1",
    date: "2026-06-19",
    items: [
      {
        type: "improved",
        en: "Planned income and expenses now appear in the dashboard's breakdown charts in a lighter shade — so amounts you've planned but not yet received or paid are visible at a glance, set apart from what's already realized.",
        pt: "Receitas e gastos planejados agora aparecem nos gráficos de detalhamento do painel em um tom mais claro — então valores que você planejou mas ainda não recebeu ou pagou ficam visíveis num relance, separados do que já foi realizado.",
      },
    ],
  },
  {
    version: "0.2.20-beta.1",
    date: "2026-06-19",
    items: [
      {
        type: "improved",
        en: "Importing a bank statement now lands in your transactions by default, and you can set each row as an expense or income right in the review step — so bringing in last month's statement to catch up is much faster.",
        pt: "A importação de extrato agora cai nas suas transações por padrão, e você pode definir cada linha como gasto ou receita já na revisão — então trazer o extrato do mês passado para se atualizar fica muito mais rápido.",
      },
    ],
  },
  {
    version: "0.2.19-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: 'Record the dividends, JCP and coupons (proventos) your investments pay — add a "Income" movement and it shows in the position\'s history (without changing your invested total) and counts toward your annualized return.',
        pt: 'Registre os dividendos, JCP e cupons (proventos) que seus investimentos pagam — adicione uma movimentação de "Provento" e ela aparece no histórico da posição (sem alterar seu total investido) e entra na sua rentabilidade anualizada.',
      },
      {
        type: "added",
        en: "Each position now shows its yield on cost — the proventos you've received as a percentage of what you invested.",
        pt: "Cada posição agora mostra seu yield on cost — os proventos recebidos como porcentagem do que você investiu.",
      },
    ],
  },
  {
    version: "0.2.18-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: 'A new "Returns by asset" table on the Investments page lays your marked positions side by side — invested, current value, return and annualized rate (XIRR) — with a portfolio total row.',
        pt: 'Uma nova tabela "Rentabilidade por ativo" na página de Investimentos mostra suas posições marcadas lado a lado — investido, valor atual, retorno e taxa anualizada (XIRR) — com uma linha de total da carteira.',
      },
    ],
  },
  {
    version: "0.2.17-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: "Your portfolio's \"% do CDI\" is now measured against the CDI actually paid over the period you've held your investments — not just today's rate — so it's accurate even when the rate has moved.",
        pt: 'O "% do CDI" da sua carteira agora é medido contra o CDI efetivamente pago no período em que você manteve os investimentos — não só a taxa de hoje — então fica correto mesmo quando a taxa muda.',
      },
      {
        type: "added",
        en: "See your real return — how much you've earned above inflation (IPCA) — on the portfolio return card.",
        pt: "Veja sua rentabilidade real — quanto você ganhou acima da inflação (IPCA) — no cartão de rentabilidade da carteira.",
      },
    ],
  },
  {
    version: "0.2.16-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "fixed",
        en: 'Default category icons (Housing, Food, Transport…) show their emoji again instead of a text label like "home" or "shopping-bag".',
        pt: 'Os ícones das categorias padrão (Moradia, Alimentação, Transporte…) voltam a mostrar o emoji em vez de um rótulo de texto como "home" ou "shopping-bag".',
      },
    ],
  },
  {
    version: "0.2.15-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: "Budgets can now track investments and goals, not just spending categories — assign specific investments or goals to a budget and see how much you've put toward them this month against its target.",
        pt: "Os orçamentos agora acompanham investimentos e cofrinhos, não só categorias de gastos — atribua investimentos ou cofrinhos a um orçamento e veja quanto você destinou a eles no mês em relação à meta.",
      },
    ],
  },
  {
    version: "0.2.14-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: "See your annualized return (XIRR) on each investment and across your whole portfolio — the money-weighted return that accounts for the timing of every aporte and resgate.",
        pt: "Veja sua rentabilidade anualizada (XIRR) em cada investimento e na carteira toda — ponderada pelo tempo de cada aporte e resgate.",
      },
      {
        type: "added",
        en: 'The portfolio return card now shows how you\'re tracking against CDI (e.g. "112% do CDI").',
        pt: 'O cartão de rentabilidade da carteira agora mostra como você está em relação ao CDI (ex.: "112% do CDI").',
      },
    ],
  },
  {
    version: "0.2.13-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: "Investments now track each position's current value and show your real return — in reais and %, per asset and across your whole portfolio.",
        pt: "Os investimentos agora acompanham o valor atual de cada posição e mostram sua rentabilidade real — em reais e %, por ativo e na carteira toda.",
      },
      {
        type: "added",
        en: "Record withdrawals (resgates) on an investment, not just contributions — your invested total nets them out.",
        pt: "Registre resgates em um investimento, não só aportes — o total investido já desconta os resgates.",
      },
      {
        type: "added",
        en: "More asset classes for Brazilian investors: real estate funds (FII), ETFs, crypto, poupança, previdência and COE.",
        pt: "Mais classes de ativos para o investidor brasileiro: fundos imobiliários (FII), ETFs, cripto, poupança, previdência e COE.",
      },
      {
        type: "added",
        en: "Tag each position with its institution, maturity, liquidity, quantity/average price and benchmark (% of CDI, IPCA+, prefixed or Ibovespa).",
        pt: "Marque cada posição com instituição, vencimento, liquidez, quantidade/preço médio e indexador (% do CDI, IPCA+, prefixado ou Ibovespa).",
      },
    ],
  },
  {
    version: "0.2.12-beta.1",
    date: "2026-06-18",
    items: [
      {
        type: "added",
        en: "Notifications can now be dismissed — clear them one at a time, or all at once, from the bell.",
        pt: "Agora dá para dispensar notificações — uma de cada vez, ou todas de uma vez, pelo sino.",
      },
      {
        type: "added",
        en: "Pick an icon for your categories and budgets from a new emoji picker.",
        pt: "Escolha um ícone para suas categorias e orçamentos com o novo seletor de emojis.",
      },
      {
        type: "fixed",
        en: "The color picker now keeps the swatch and the hex value in sync when creating categories, budgets and cards.",
        pt: "O seletor de cor agora mantém a amostra e o valor hexadecimal sincronizados ao criar categorias, orçamentos e cartões.",
      },
    ],
  },
  {
    version: "0.2.11-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "improved",
        en: "Much more of the app is now fully translated — charts, dialogs, status badges, empty states and error pages — so Portuguese is consistent everywhere.",
        pt: "Muito mais do app agora está totalmente traduzido — gráficos, diálogos, status, estados vazios e páginas de erro — para o português ficar consistente em todo lugar.",
      },
      {
        type: "improved",
        en: "New accounts in Brazil now start with categories in Portuguese (Moradia, Alimentação, Salário…).",
        pt: "Novas contas no Brasil agora começam com categorias em português (Moradia, Alimentação, Salário…).",
      },
    ],
  },
  {
    version: "0.2.10-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "fixed",
        en: 'Recurring expenses no longer copy a "paid" status into future months — only the current month keeps the status you picked, and upcoming months are created as planned.',
        pt: 'Despesas recorrentes não copiam mais o status "paga" para os meses futuros — só o mês atual mantém o status que você escolheu, e os próximos meses são criados como planejados.',
      },
    ],
  },
  {
    version: "0.2.9-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "added",
        en: "You can now send feedback, ask for support, or report a bug right from the sidebar — we read every message.",
        pt: "Agora você pode enviar feedback, pedir ajuda ou relatar um bug direto pela barra lateral — a gente lê cada mensagem.",
      },
    ],
  },
  {
    version: "0.2.8-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "improved",
        en: "The exported monthly report PDF now matches Arcula's look — an emerald header with the logo, income/expense/balance summary cards, and a cleaner branded table.",
        pt: "O PDF do relatório mensal exportado agora tem a cara do Arcula — cabeçalho esmeralda com o logo, cartões de receitas/despesas/saldo e uma tabela mais limpa e com a marca.",
      },
    ],
  },
  {
    version: "0.2.7-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "improved",
        en: "Sharing a Arcula link now shows a rich preview — title, description and a branded image — on WhatsApp, X and other apps, and the site is easier to find in search.",
        pt: "Compartilhar um link do Arcula agora mostra uma prévia rica — título, descrição e uma imagem da marca — no WhatsApp, X e outros apps, e o site fica mais fácil de achar nas buscas.",
      },
    ],
  },
  {
    version: "0.2.6-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "improved",
        en: "A redesigned welcome page that walks through everything Arcula does — tracking, cards and parcelas, budgets and goals, investments, and the AI co-pilot.",
        pt: "Uma página de boas-vindas redesenhada que mostra tudo que o Arcula faz — controle, cartões e parcelas, orçamentos e metas, investimentos e o copiloto de IA.",
      },
    ],
  },
  {
    version: "0.2.5-beta.1",
    date: "2026-06-17",
    items: [
      {
        type: "improved",
        en: "Faster loading across the app — the dashboard's trend and summaries load in fewer round-trips, savings goals load in a single query, API responses are compressed, and bundles are leaner.",
        pt: "Carregamento mais rápido em todo o app — as tendências e resumos do painel carregam com menos idas ao servidor, os cofrinhos carregam em uma única consulta, as respostas da API são comprimidas e os pacotes ficaram mais enxutos.",
      },
    ],
  },
  {
    version: "0.2.4-beta.1",
    date: "2026-06-16",
    items: [
      {
        type: "added",
        en: "The AI assistant can now answer questions about your purchase wishlist — planned items, prices, and totals.",
        pt: "O assistente de IA agora responde perguntas sobre sua lista de desejos — itens planejados, preços e totais.",
      },
      {
        type: "added",
        en: "A dismissible banner now flags that Arcula is in beta, so bugs and rough edges are expected.",
        pt: "Um aviso dispensável agora indica que o Arcula está em beta, então bugs e detalhes fora do lugar são esperados.",
      },
      {
        type: "improved",
        en: "The spending breakdown charts now sit right below your balance on the dashboard for quicker access.",
        pt: "Os gráficos de detalhamento agora ficam logo abaixo do seu saldo no painel, para acesso mais rápido.",
      },
    ],
  },
  {
    version: "0.2.3-beta.1",
    date: "2026-06-16",
    items: [
      {
        type: "added",
        en: "Recording a back-dated installment purchase now offers to mark the already-elapsed installments as paid.",
        pt: "Ao registrar uma compra parcelada com data anterior, agora é possível marcar as parcelas já vencidas como pagas.",
      },
    ],
  },
  {
    version: "0.2.2-beta.1",
    date: "2026-06-16",
    items: [
      {
        type: "added",
        en: "The sidebar now flags new releases, so you'll know when there's something new in the changelog.",
        pt: "A barra lateral agora sinaliza novas versões, para você saber quando há novidades no changelog.",
      },
    ],
  },
  {
    version: "0.2.1-beta.1",
    date: "2026-06-16",
    items: [
      {
        type: "improved",
        en: "The dashboard's investment cards now explain what active vs. planned investments and CDI yields mean.",
        pt: "Os cartões de investimento do painel agora explicam o que são investimentos ativos vs. planejados e os rendimentos do CDI.",
      },
    ],
  },
  {
    version: "0.2.0-beta.1",
    date: "2026-06-16",
    items: [
      {
        type: "added",
        en: "Guided onboarding now hands you off to your first transaction, a budget, or the dashboard.",
        pt: "A integração guiada agora leva você à sua primeira transação, a um orçamento ou ao painel.",
      },
      {
        type: "added",
        en: "A first-run dashboard with a getting-started checklist for new accounts.",
        pt: "Um painel de primeira utilização com um checklist de primeiros passos para novas contas.",
      },
      {
        type: "added",
        en: "Plain-language info hints across the app — CDI, planned vs. realized, card closing/due day, budgets and goals.",
        pt: "Dicas explicativas em todo o app — CDI, planejado vs. realizado, fechamento/vencimento do cartão, orçamentos e metas.",
      },
      {
        type: "added",
        en: "A quick-add button and a mobile bottom navigation bar.",
        pt: "Um botão de adição rápida e uma barra de navegação inferior no celular.",
      },
      {
        type: "added",
        en: "This changelog, so you can see what's new in each release.",
        pt: "Este changelog, para você acompanhar as novidades de cada versão.",
      },
      {
        type: "improved",
        en: "The sidebar is grouped into Overview, Money, Plan and Setup.",
        pt: "A barra lateral foi agrupada em Visão geral, Dinheiro, Planejamento e Configuração.",
      },
      {
        type: "improved",
        en: "Assistant suggestions send on tap, and the dashboard can generate its whole monthly review at once.",
        pt: "As sugestões do assistente são enviadas com um toque, e o painel pode gerar toda a análise do mês de uma vez.",
      },
    ],
  },
  {
    version: "0.1.0-beta.1",
    date: "2026-03-22",
    items: [
      {
        type: "added",
        en: "Initial beta: transactions, credit cards, installments, investments, goals, budgets and a wishlist — plus an AI assistant and CSV import.",
        pt: "Beta inicial: transações, cartões de crédito, parcelamentos, investimentos, metas, orçamentos e lista de desejos — além de um assistente de IA e importação de CSV.",
      },
    ],
  },
];
