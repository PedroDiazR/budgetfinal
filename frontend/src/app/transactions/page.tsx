import { Suspense } from "react";
import TransactionsPageClient from "./TransactionsPageClient";

export default function TransactionsPage() {
  return (
    <Suspense fallback={<div>Loading transactions...</div>}>
      <TransactionsPageClient />
    </Suspense>
  );
}
