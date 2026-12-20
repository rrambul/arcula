/**
 * Legal copy for the Terms of Service and Privacy Policy pages, per locale.
 *
 * ⚠️ These are starting templates, not legal advice. Before relying on them in
 * production, have them reviewed by qualified counsel and fill in the real
 * controller entity (name / CNPJ), address, contact email and DPO.
 */

export interface LegalSection {
  title: string;
  body: string[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export interface LegalContent {
  terms: LegalDoc;
  privacy: LegalDoc;
}

const LAST_UPDATED = "June 10, 2026";
const LAST_UPDATED_PT = "10 de junho de 2026";
// TODO: replace with your real contact / DPO address. The legal pages turn
// every mention of it into a mailto link (see lib/legal-text.ts).
export const LEGAL_CONTACT = "privacy@arcula.app";
const CONTACT = LEGAL_CONTACT;

const en: LegalContent = {
  terms: {
    title: "Terms of service",
    updated: `Last updated: ${LAST_UPDATED}`,
    intro:
      "These Terms govern your use of Arcula (the “Service”). By creating an account or using the Service, you agree to these Terms. If you do not agree, do not use the Service.",
    sections: [
      {
        title: "1. The Service",
        body: [
          "Arcula is a personal finance application that helps you record and visualize your spending, income, cards, investments, budgets and goals. It is an organizational tool for your own information.",
          "Arcula does not provide financial, investment, tax or legal advice, and nothing in the Service should be relied upon as such.",
        ],
      },
      {
        title: "2. Eligibility and your account",
        body: [
          "You must be at least 18 years old to use the Service. You are responsible for the information you provide and for keeping your login credentials secure.",
          "You are responsible for all activity that happens under your account. Notify us promptly of any unauthorized use.",
        ],
      },
      {
        title: "3. Acceptable use",
        body: [
          "You agree not to misuse the Service: no unlawful use, no attempts to disrupt or gain unauthorized access, no reverse engineering, and no use that infringes others’ rights.",
        ],
      },
      {
        title: "4. AI features",
        body: [
          "Some features use artificial intelligence to suggest categories, generate insights, scan receipts and answer questions about your data. AI outputs are generated automatically and may be incomplete or inaccurate.",
          "AI suggestions are informational only and are not financial, investment or tax advice. Always review them and never rely on them for important decisions without your own judgment. See our Privacy Policy for how AI processing handles your data.",
        ],
      },
      {
        title: "5. Your data and content",
        body: [
          "You own the financial data you enter. You grant us the limited rights needed to store and process that data to operate the Service for you (including the AI processing described in the Privacy Policy).",
          "You can export your data or delete your account at any time from Settings.",
        ],
      },
      {
        title: "6. Intellectual property",
        body: [
          "The Service, including its software, design and branding, is owned by us and protected by applicable laws. These Terms do not grant you any rights to our intellectual property beyond using the Service.",
        ],
      },
      {
        title: "7. Disclaimers",
        body: [
          "The Service is provided “as is” and “as available”, without warranties of any kind, to the fullest extent permitted by law. We do not warrant that the Service will be uninterrupted, error-free or that any calculation or AI output is accurate.",
        ],
      },
      {
        title: "8. Limitation of liability",
        body: [
          "To the fullest extent permitted by law, we are not liable for any indirect, incidental or consequential damages, or for financial decisions you make using the Service.",
        ],
      },
      {
        title: "9. Termination",
        body: [
          "You may stop using the Service and delete your account at any time. We may suspend or terminate access if you violate these Terms or to protect the Service and its users.",
        ],
      },
      {
        title: "10. Changes to these Terms",
        body: [
          "We may update these Terms from time to time. When we do, we will revise the “last updated” date and, where appropriate, notify you. Continued use after changes means you accept the updated Terms.",
        ],
      },
      {
        title: "11. Governing law",
        body: [
          "These Terms are governed by the laws of the Federative Republic of Brazil, and any disputes will be subject to the courts of Brazil, without prejudice to mandatory consumer-protection rules.",
        ],
      },
      {
        title: "12. Contact",
        body: [`Questions about these Terms? Contact us at ${CONTACT}.`],
      },
    ],
  },
  privacy: {
    title: "Privacy policy",
    updated: `Last updated: ${LAST_UPDATED}`,
    intro:
      "This Privacy Policy explains how Arcula collects, uses and protects your personal data, and your rights under the Brazilian General Data Protection Law (LGPD, Law No. 13.709/2018) and similar laws. We are the controller of the personal data processed through the Service.",
    sections: [
      {
        title: "1. Data we collect",
        body: [
          "Account data: your email address and authentication details, and an optional display name and currency preference.",
          "Financial data you enter: transactions, categories, budgets, credit cards, investments, funds, goals and any notes, tags or receipt images you add.",
          "Usage and device data: basic technical information needed to operate the app securely (for example, log and error data).",
        ],
      },
      {
        title: "2. How we use your data",
        body: [
          "To provide the Service: store and display your finances, run calculations, and sync across web and mobile.",
          "To power AI features you choose to use (see section 4).",
          "To keep the Service secure, prevent abuse, and comply with legal obligations.",
        ],
      },
      {
        title: "3. Legal bases (LGPD)",
        body: [
          "We process your data based on: performance of our contract with you (to provide the Service), your consent (for optional features such as AI), our legitimate interests (security and improvement), and compliance with legal obligations.",
        ],
      },
      {
        title: "4. AI features and your data",
        body: [
          "When you use AI features (smart categorization, insights, chat, receipt scanning, recommendations, anomaly detection, health score and cashflow), the relevant financial data — and, for receipt scanning, the image you upload — is sent to our AI provider, Anthropic, to generate the response.",
          "This data is processed only to produce your result and is handled under Anthropic’s data-processing terms; inputs sent to the API are not used to train Anthropic’s models. You can use Arcula fully without enabling AI features.",
        ],
      },
      {
        title: "5. How we share data",
        body: [
          "We do not sell your personal data. We share it only with service providers (sub-processors) that help us run the Service, under appropriate safeguards:",
          "Supabase (authentication and database), Anthropic (AI processing), Railway (application hosting), and — only if you consent — PostHog (privacy-friendly product analytics). Each processes data only as needed to provide their service to us.",
        ],
      },
      {
        title: "6. Data retention",
        body: [
          "We keep your data while your account is active. When you delete your account, your personal data is deleted, except where we must retain limited information to comply with the law.",
        ],
      },
      {
        title: "7. Your rights",
        body: [
          "Under the LGPD you have the right to confirm processing and access your data, correct it, request anonymization, portability or deletion, obtain information about sharing, and withdraw consent.",
          "You can exercise the main rights directly in Settings: export all of your data as a file, or delete your account and its data. For any other request, contact us at " +
            CONTACT +
            ".",
        ],
      },
      {
        title: "8. Cookies and local storage",
        body: [
          "We use essential cookies to keep you signed in. With your consent (via our cookie notice), we also use privacy-friendly analytics cookies (PostHog) to understand how the product is used — with no session recording and respecting Do-Not-Track. We use your browser’s local storage to remember preferences (such as theme, currency and locally cached AI results). We do not use advertising cookies, and you can decline analytics without losing any functionality.",
        ],
      },
      {
        title: "9. Security",
        body: [
          "Data is encrypted in transit, access is restricted, and database rows are isolated per user. No method of transmission or storage is 100% secure, but we work to protect your information.",
        ],
      },
      {
        title: "10. International transfers",
        body: [
          "Some of our providers may process data on servers outside Brazil. Where that happens, we rely on appropriate safeguards as required by the LGPD.",
        ],
      },
      {
        title: "11. Children",
        body: [
          "The Service is not directed to children and is intended for users 18 and older. We do not knowingly collect data from children.",
        ],
      },
      {
        title: "12. Changes to this policy",
        body: [
          "We may update this policy. We will revise the “last updated” date above and, where appropriate, notify you of material changes.",
        ],
      },
      {
        title: "13. Contact",
        body: [`For privacy questions or to exercise your rights, contact us at ${CONTACT}.`],
      },
    ],
  },
};

const ptBR: LegalContent = {
  terms: {
    title: "Termos de uso",
    updated: `Última atualização: ${LAST_UPDATED_PT}`,
    intro:
      "Estes Termos regem o uso do Arcula (o “Serviço”). Ao criar uma conta ou usar o Serviço, você concorda com estes Termos. Se não concordar, não use o Serviço.",
    sections: [
      {
        title: "1. O Serviço",
        body: [
          "O Arcula é um aplicativo de finanças pessoais que ajuda você a registrar e visualizar seus gastos, receitas, cartões, investimentos, orçamentos e metas. É uma ferramenta de organização das suas próprias informações.",
          "O Arcula não fornece aconselhamento financeiro, de investimentos, tributário ou jurídico, e nada no Serviço deve ser tratado como tal.",
        ],
      },
      {
        title: "2. Elegibilidade e sua conta",
        body: [
          "Você deve ter pelo menos 18 anos para usar o Serviço. Você é responsável pelas informações que fornece e por manter suas credenciais de acesso seguras.",
          "Você é responsável por toda atividade realizada na sua conta. Avise-nos imediatamente sobre qualquer uso não autorizado.",
        ],
      },
      {
        title: "3. Uso aceitável",
        body: [
          "Você concorda em não usar o Serviço de forma indevida: nada de uso ilegal, tentativas de interromper ou obter acesso não autorizado, engenharia reversa ou uso que viole direitos de terceiros.",
        ],
      },
      {
        title: "4. Recursos de IA",
        body: [
          "Alguns recursos usam inteligência artificial para sugerir categorias, gerar insights, ler recibos e responder perguntas sobre seus dados. As respostas de IA são geradas automaticamente e podem ser incompletas ou imprecisas.",
          "As sugestões de IA são apenas informativas e não constituem aconselhamento financeiro, de investimentos ou tributário. Sempre revise-as e nunca dependa delas para decisões importantes sem o seu próprio julgamento. Veja a Política de Privacidade sobre como a IA trata seus dados.",
        ],
      },
      {
        title: "5. Seus dados e conteúdo",
        body: [
          "Os dados financeiros que você insere pertencem a você. Você nos concede os direitos limitados necessários para armazenar e processar esses dados a fim de operar o Serviço (incluindo o processamento de IA descrito na Política de Privacidade).",
          "Você pode exportar seus dados ou excluir sua conta a qualquer momento em Configurações.",
        ],
      },
      {
        title: "6. Propriedade intelectual",
        body: [
          "O Serviço, incluindo seu software, design e marca, pertence a nós e é protegido pelas leis aplicáveis. Estes Termos não concedem a você direitos sobre nossa propriedade intelectual além do uso do Serviço.",
        ],
      },
      {
        title: "7. Isenções de garantia",
        body: [
          "O Serviço é fornecido “no estado em que se encontra” e “conforme disponível”, sem garantias de qualquer tipo, na máxima extensão permitida por lei. Não garantimos que o Serviço será ininterrupto, livre de erros ou que qualquer cálculo ou resposta de IA seja exato.",
        ],
      },
      {
        title: "8. Limitação de responsabilidade",
        body: [
          "Na máxima extensão permitida por lei, não somos responsáveis por danos indiretos, incidentais ou consequenciais, nem por decisões financeiras que você tome usando o Serviço.",
        ],
      },
      {
        title: "9. Rescisão",
        body: [
          "Você pode parar de usar o Serviço e excluir sua conta a qualquer momento. Podemos suspender ou encerrar o acesso caso você viole estes Termos ou para proteger o Serviço e seus usuários.",
        ],
      },
      {
        title: "10. Alterações destes Termos",
        body: [
          "Podemos atualizar estes Termos periodicamente. Quando o fizermos, revisaremos a data de “última atualização” e, quando apropriado, avisaremos você. O uso contínuo após as alterações significa que você as aceita.",
        ],
      },
      {
        title: "11. Lei aplicável",
        body: [
          "Estes Termos são regidos pelas leis da República Federativa do Brasil, e eventuais disputas estarão sujeitas aos tribunais brasileiros, sem prejuízo das normas cogentes de proteção ao consumidor.",
        ],
      },
      {
        title: "12. Contato",
        body: [`Dúvidas sobre estes Termos? Entre em contato em ${CONTACT}.`],
      },
    ],
  },
  privacy: {
    title: "Política de privacidade",
    updated: `Última atualização: ${LAST_UPDATED_PT}`,
    intro:
      "Esta Política de Privacidade explica como o Arcula coleta, usa e protege seus dados pessoais, e seus direitos sob a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018) e leis semelhantes. Somos o controlador dos dados pessoais tratados por meio do Serviço.",
    sections: [
      {
        title: "1. Dados que coletamos",
        body: [
          "Dados de conta: seu endereço de e-mail e dados de autenticação, além de um nome de exibição e preferência de moeda opcionais.",
          "Dados financeiros que você insere: transações, categorias, orçamentos, cartões, investimentos, reservas, metas e quaisquer notas, tags ou imagens de recibos que você adicionar.",
          "Dados de uso e dispositivo: informações técnicas básicas necessárias para operar o app com segurança (por exemplo, dados de log e de erro).",
        ],
      },
      {
        title: "2. Como usamos seus dados",
        body: [
          "Para fornecer o Serviço: armazenar e exibir suas finanças, executar cálculos e sincronizar entre web e celular.",
          "Para viabilizar os recursos de IA que você optar por usar (veja a seção 4).",
          "Para manter o Serviço seguro, prevenir abusos e cumprir obrigações legais.",
        ],
      },
      {
        title: "3. Bases legais (LGPD)",
        body: [
          "Tratamos seus dados com base em: execução do contrato com você (para fornecer o Serviço), seu consentimento (para recursos opcionais como IA), nossos legítimos interesses (segurança e melhoria) e cumprimento de obrigações legais.",
        ],
      },
      {
        title: "4. Recursos de IA e seus dados",
        body: [
          "Quando você usa recursos de IA (categorização inteligente, insights, chat, leitura de recibos, recomendações, detecção de anomalias, score de saúde e fluxo de caixa), os dados financeiros relevantes — e, na leitura de recibos, a imagem que você envia — são enviados ao nosso provedor de IA, a Anthropic, para gerar a resposta.",
          "Esses dados são tratados apenas para produzir o seu resultado, sob os termos de tratamento de dados da Anthropic; as entradas enviadas à API não são usadas para treinar os modelos da Anthropic. Você pode usar o Arcula integralmente sem ativar os recursos de IA.",
        ],
      },
      {
        title: "5. Como compartilhamos dados",
        body: [
          "Não vendemos seus dados pessoais. Nós os compartilhamos apenas com prestadores de serviço (suboperadores) que nos ajudam a operar o Serviço, sob salvaguardas adequadas:",
          "Supabase (autenticação e banco de dados), Anthropic (processamento de IA), Railway (hospedagem) e — somente com seu consentimento — PostHog (análise de uso com foco em privacidade). Cada um trata os dados apenas no necessário para nos prestar seu serviço.",
        ],
      },
      {
        title: "6. Retenção de dados",
        body: [
          "Mantemos seus dados enquanto sua conta estiver ativa. Ao excluir sua conta, seus dados pessoais são apagados, exceto quando precisarmos reter informações limitadas para cumprir a lei.",
        ],
      },
      {
        title: "7. Seus direitos",
        body: [
          "Pela LGPD, você tem direito a confirmar o tratamento e acessar seus dados, corrigi-los, solicitar anonimização, portabilidade ou exclusão, obter informações sobre compartilhamento e revogar o consentimento.",
          "Você pode exercer os principais direitos diretamente em Configurações: exportar todos os seus dados em um arquivo ou excluir sua conta e seus dados. Para qualquer outra solicitação, entre em contato em " +
            CONTACT +
            ".",
        ],
      },
      {
        title: "8. Cookies e armazenamento local",
        body: [
          "Usamos cookies essenciais para manter você conectado. Com o seu consentimento (pelo aviso de cookies), também usamos cookies de análise com foco em privacidade (PostHog) para entender como o produto é usado — sem gravação de sessão e respeitando o Do-Not-Track. Usamos o armazenamento local do seu navegador para lembrar preferências (como tema, moeda e resultados de IA em cache local). Não usamos cookies de publicidade, e você pode recusar a análise sem perder nenhuma funcionalidade.",
        ],
      },
      {
        title: "9. Segurança",
        body: [
          "Os dados são criptografados em trânsito, o acesso é restrito e as linhas do banco de dados são isoladas por usuário. Nenhum método de transmissão ou armazenamento é 100% seguro, mas trabalhamos para proteger suas informações.",
        ],
      },
      {
        title: "10. Transferências internacionais",
        body: [
          "Alguns de nossos provedores podem tratar dados em servidores fora do Brasil. Quando isso ocorre, adotamos as salvaguardas exigidas pela LGPD.",
        ],
      },
      {
        title: "11. Crianças",
        body: [
          "O Serviço não é direcionado a crianças e destina-se a usuários com 18 anos ou mais. Não coletamos intencionalmente dados de crianças.",
        ],
      },
      {
        title: "12. Alterações nesta política",
        body: [
          "Podemos atualizar esta política. Revisaremos a data de “última atualização” acima e, quando apropriado, avisaremos você sobre mudanças relevantes.",
        ],
      },
      {
        title: "13. Contato",
        body: [
          `Para dúvidas de privacidade ou para exercer seus direitos, entre em contato em ${CONTACT}.`,
        ],
      },
    ],
  },
};

const CONTENT: Record<string, LegalContent> = { en, "pt-BR": ptBR };

export function getLegalContent(locale: string): LegalContent {
  return CONTENT[locale] ?? en;
}
