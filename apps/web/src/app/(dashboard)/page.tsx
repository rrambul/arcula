import { pageMetadata } from "@/lib/page-metadata";
import { DashboardHome } from "./dashboard-home";

export const generateMetadata = pageMetadata("dashboard");

export default function DashboardPage() {
  return <DashboardHome />;
}
