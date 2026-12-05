import { requirePageUser } from "@/lib/crm/auth";
import { Card, PageHeader } from "@/components/crm/ui";
import WebsiteForm from "../WebsiteForm";

export default async function NewWebsite() {
  await requirePageUser("OWNER");
  return (
    <>
      <PageHeader title="Add website" subtitle="Each website has its own audience, voice, keywords, autonomy and publishing target." />
      <Card><WebsiteForm /></Card>
    </>
  );
}
