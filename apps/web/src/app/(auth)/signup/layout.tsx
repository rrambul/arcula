import { authMetadata } from "@/lib/auth-metadata";

export const generateMetadata = authMetadata("metaSignUp");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
