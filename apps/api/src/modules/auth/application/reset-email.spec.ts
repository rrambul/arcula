import { resetEmail } from "./reset-email";

describe("resetEmail", () => {
  it("writes the link into a Portuguese email by default", () => {
    const mail = resetEmail("https://home.test/update-password?token=abc", "pt-BR");
    expect(mail.subject).toContain("senha");
    expect(mail.text).toContain("https://home.test/update-password?token=abc");
  });

  it("writes an English email for en", () => {
    const mail = resetEmail("https://home.test/x", "en");
    expect(mail.subject).toBe("Reset your Arcula password");
    expect(mail.text).toContain("https://home.test/x");
  });
});
