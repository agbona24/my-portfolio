import { requirePageUser } from "@/lib/crm/auth";
import { getSettings } from "@/lib/crm/settings";
import Sidebar from "@/components/crm/Sidebar";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const settings = await getSettings();
  return (
    <div className="min-h-screen bg-white">
      <Sidebar user={{ name: user.name, role: user.role }} agentState={settings.agentState} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
