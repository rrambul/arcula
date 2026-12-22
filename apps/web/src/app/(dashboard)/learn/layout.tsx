import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata("learn");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
