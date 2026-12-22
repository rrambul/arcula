import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata("whatsNew");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
