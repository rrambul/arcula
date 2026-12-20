import { authMetadata } from "@/lib/auth-metadata";

export const generateMetadata = authMetadata("metaSetup");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
