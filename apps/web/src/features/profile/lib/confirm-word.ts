/**
 * Whether what the user typed is the confirmation word. Case and the spaces
 * around it do not matter ("excluir " counts), since typing it is about intent,
 * not about getting the caps right on a phone keyboard.
 */
export function matchesConfirmWord(typed: string, word: string, locale: string): boolean {
  return typed.trim().toLocaleUpperCase(locale) === word.toLocaleUpperCase(locale);
}
