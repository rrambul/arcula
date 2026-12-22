import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata("title", "admin");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
