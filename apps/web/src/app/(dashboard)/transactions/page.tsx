import { TransactionType } from "@arcula/shared-types";
import { TransactionList } from "@/features/transactions";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; type?: string; q?: string }>;
}) {
  const params = await searchParams;
  const initialType = params.type === "income" ? TransactionType.RECEIVABLE : undefined;

  return (
    <div className="space-y-6">
      <TransactionList
        autoCreate={params.new === "1"}
        initialType={initialType}
        initialSearch={params.q}
      />
    </div>
  );
}
