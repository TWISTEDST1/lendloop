"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { LoanList } from "@/components/LoanList";
import { PageHead } from "@/components/ui";

export default function IncomingPage() {
  const loans = useQuery(api.loans.incoming);
  return (
    <>
      <PageHead
        title="Incoming requests"
        subtitle="Approve or decline requests for your tools. Overlapping requests are declined automatically when you approve one."
      />
      <LoanList loans={loans} view="lender" empty="Nobody has asked to borrow your tools yet." />
    </>
  );
}
