import { ConfigService } from "@nestjs/config";
import { DEFAULT_MAIL_FROM, SmtpMailer } from "./smtp-mailer";

const sendMail = jest.fn().mockResolvedValue({});
jest.mock("nodemailer", () => ({
  createTransport: jest.fn(() => ({ sendMail })),
}));

const config = (values: Record<string, string | undefined>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe("SmtpMailer", () => {
  beforeEach(() => sendMail.mockClear());

  it("is off without SMTP_URL and refuses to send", async () => {
    const mailer = new SmtpMailer(config({}));
    expect(mailer.enabled).toBe(false);
    await expect(mailer.send({ to: "a@b.co", subject: "s", text: "t" })).rejects.toThrow(
      "SMTP is not configured",
    );
  });

  it("sends from MAIL_FROM when SMTP_URL is set", async () => {
    const mailer = new SmtpMailer(
      config({ SMTP_URL: "smtp://localhost:25", MAIL_FROM: "Home <me@home.test>" }),
    );
    expect(mailer.enabled).toBe(true);
    await mailer.send({ to: "a@b.co", subject: "Hi", text: "Body" });
    expect(sendMail).toHaveBeenCalledWith({
      from: "Home <me@home.test>",
      to: "a@b.co",
      subject: "Hi",
      text: "Body",
    });
  });

  it("falls back to a default sender", async () => {
    const mailer = new SmtpMailer(config({ SMTP_URL: "smtp://localhost:25" }));
    await mailer.send({ to: "a@b.co", subject: "Hi", text: "Body" });
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from: DEFAULT_MAIL_FROM }));
  });
});
