import { MyListings } from "@/components/MyListings";
import { PageHead } from "@/components/ui";

export default function ListingsPage() {
  return (
    <>
      <PageHead title="My listings" subtitle="Share the tools you rarely use. You approve every loan yourself." />
      <MyListings />
    </>
  );
}
