import { resetPassword } from "./reset-password-command";

/**
 * Prints a one-time password reset link, for when nobody can sign in. Run it
 * inside the API container:
 *
 *   docker compose exec api node dist/cli/reset-password.js you@example.com
 */
resetPassword(process.argv[2], console).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
