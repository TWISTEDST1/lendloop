import { BrowseTools } from "@/components/BrowseTools";
import { PageHead } from "@/components/ui";

export default function BrowsePage() {
  return (
    <>
      <PageHead title="Browse tools" subtitle="Everything your neighbours are happy to lend. Pick dates and send a request." />
      <BrowseTools />
    </>
  );
}
