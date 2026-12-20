import type { AppLocale } from "../../../shared/domain/locale";
import type { MailMessage } from "./ports/mailer.interface";

/** The password reset email, in the language the request asked for. */
export function resetEmail(url: string, locale: AppLocale): Omit<MailMessage, "to"> {
  if (locale === "en") {
    return {
      subject: "Reset your Arcula password",
      text: [
        "Someone asked to reset the password of your Arcula account.",
        "",
        `Open this link within one hour to choose a new password:\n${url}`,
        "",
        "If it was not you, ignore this email. Your password stays the same.",
      ].join("\n"),
    };
  }
  return {
    subject: "Redefina sua senha do Arcula",
    text: [
      "Alguém pediu para redefinir a senha da sua conta do Arcula.",
      "",
      `Abra este link em até uma hora para escolher uma nova senha:\n${url}`,
      "",
      "Se não foi você, ignore este email. Sua senha continua a mesma.",
    ].join("\n"),
  };
}
