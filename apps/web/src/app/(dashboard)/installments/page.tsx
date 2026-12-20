"use client";

import { InstallmentList } from "@/features/installments";
import { TourAutoStart } from "@/features/guides";

export default function InstallmentsPage() {
  return (
    <>
      <TourAutoStart tourId="installments" />
      <InstallmentList />
    </>
  );
}
