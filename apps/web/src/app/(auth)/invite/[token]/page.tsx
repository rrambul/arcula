import { redirect } from "next/navigation";

/** An invite link: the sign-up page reads the token from its query. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  redirect(`/signup?invite=${encodeURIComponent(token)}`);
}
