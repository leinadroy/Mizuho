import type { Metadata } from "next";
import type { WriteSwitchRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { apiFetch } from "@/lib/api";
import { getAccess } from "@/lib/session";
import { SwitchCard } from "./switch-card";

export const metadata: Metadata = { title: "Saklar Approve" };

export default async function WriteSwitchesPage() {
  const { view, edit } = await getAccess("write-switches");
  if (!view) return <><PageHeader title="Saklar Approve" /><Forbidden /></>;
  const switches = await apiFetch<WriteSwitchRow[]>("/write-switches");
  return (
    <div>
      <PageHeader
        title="Saklar Approve"
        description="Buka atau kunci tombol Approve LKH, CC, dan SKT. Selama terkunci, tombol Approve tidak menulis apa pun ke database aplikasi lama."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {switches.map((s) => <SwitchCard key={s.feature} s={s} canEdit={edit} />)}
      </div>
    </div>
  );
}
