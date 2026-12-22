import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata("installments");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
