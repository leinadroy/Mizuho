import { LKH_STATUS_LABEL, type LkhStatus } from "@mizuho/shared";
import { StatusBadge, type Tone } from "@/components/status-badge";

const TONE: Record<LkhStatus, Tone> = { NEED_APPROVAL: "amber", APPROVED: "green", OPEN: "gray" };

export function LkhStatusBadge({ status }: { status: LkhStatus }) {
  return <StatusBadge tone={TONE[status]}>{LKH_STATUS_LABEL[status]}</StatusBadge>;
}

/** Data_Status: HOLD = menunggu diambil sistem inti, POST = sudah diambil. */
export function dataStatusLabel(s: string | null) {
  if (s === "POST") return "Terkirim ke inti";
  if (s === "HOLD") return "Antre ke inti";
  return "";
}
