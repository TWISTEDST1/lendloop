"use client";

import { useQuery } from "convex/react";
import { Search } from "lucide-react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { LoanList } from "@/components/LoanList";
import { buttonClass, PageHead } from "@/components/ui";

export default function RequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  return (
    <>
      <PageHead title="My requests" subtitle="Tools you asked to borrow, and where each request stands.">
        <Link href="/app/browse" className={buttonClass("secondary")}>
          <Search aria-hidden className="size-4" /> Find a tool
        </Link>
      </PageHead>
      <LoanList loans={loans} view="borrower" empty="You haven't asked to borrow anything yet." />
    </>
  );
}
