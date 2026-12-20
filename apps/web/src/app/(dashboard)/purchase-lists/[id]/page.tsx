import { PurchaseListDetail } from "@/features/purchase-lists";

export default async function PurchaseListRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PurchaseListDetail id={id} />;
}
