import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata("wishlist");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
