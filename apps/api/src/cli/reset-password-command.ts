import { NestFactory } from "@nestjs/core";
import { ADMIN_RESET_TTL_MS, ResetLinks } from "../modules/auth/application/reset-links";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../modules/auth/domain/repositories/user.repository.interface";
import { ResetPasswordCliModule } from "./reset-password.module";

/**
 * The last resort when nobody can sign in: prints a one-time password reset
 * link for an account. The command line entry is reset-password.ts.
 */
export async function resetPassword(
  email: string | undefined,
  out: { log: (line: string) => void; error: (line: string) => void },
): Promise<number> {
  if (!email) {
    out.error("Usage: node dist/cli/reset-password.js <email>");
    return 2;
  }
  // abortOnError off: a failed boot rejects (and is reported) instead of exiting the process.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
  const app = await NestFactory.createApplicationContext(ResetPasswordCliModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const user = await app
      .get<IUserRepository>(USER_REPOSITORY)
      .findByEmail(email.trim().toLowerCase());
    if (!user) {
      out.error(`No account has the email ${email}.`);
      return 1;
    }
    const link = await app.get(ResetLinks).create(user.id, ADMIN_RESET_TTL_MS);
    out.log(`Reset link for ${user.email} (works once, until ${link.expiresAt}):`);
    out.log(link.url);
    return 0;
  } finally {
    await app.close();
  }
}
