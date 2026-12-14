// Modul Dashboard: ringkasan kinerja penagihan dari database aplikasi lama (HANYA BACA).
// "Target" = isi LKH dari sistem inti: jumlah kontrak yang ditugaskan dan total tagihan (AMBC = pokok + bunga).
// "Realisasi" = kontrak yang dikunjungi (hasil kunjungan dari HP) dan pembayaran yang diterima (kwitansi tidak batal).

export const DASHBOARD_KEYS = [
  'dashboard-target', 'dashboard-performance', 'dashboard-lkh-history', 'dashboard-daily-monitoring', 'dashboard-national',
] as const;

export interface CollectionMetrics {
  /** Kontrak ditugaskan (baris LKH). */
  assigned: number;
  /** Kontrak yang sudah ada hasil kunjungannya. */
  visited: number;
  /** Kontrak yang membayar. */
  paidContracts: number;
  /** Total tagihan (AMBC) kontrak yang ditugaskan. */
  targetAmount: number;
  /** Total pembayaran diterima. */
  collected: number;
}

export interface DashboardRange {
  /** Tanggal yang dipakai (bawaan: tanggal LKH terakhir yang ada datanya). */
  dateFrom: string;
  dateTo: string;
}

export interface BranchTargetRow extends CollectionMetrics {
  branchId: string;
  branchName: string | null;
  collectors: number;
}

export interface CollectorPerformanceRow extends CollectionMetrics {
  collNik: string;
  collName: string | null;
  branchName: string | null;
  lkhs: number;
}

export interface LkhHistoryRow extends CollectionMetrics {
  lkhDate: string;
  lkhNo: string;
  status: 'APPROVED' | 'NEED_APPROVAL' | 'OPEN';
}

export interface DashboardResult<T> extends DashboardRange {
  rows: T[];
  total: CollectionMetrics;
}

/** Aktivitas dan hasil satu petugas lapangan pada satu hari (Collection Mobile Daily Monitoring). */
export interface FieldActivity {
  collectionAssigned: number;
  letterAssigned: number;
  ccAssigned: number;
  sktAssigned: number;
  collectionVisited: number;
  letterDelivered: number;
  ccDelivered: number;
  installmentReceived: number;
  installmentCount: number;
  repossessed: number;
}

export type HpStatus = 'INACTIVE' | 'ACTIVE' | 'CLOSED';
export const HP_STATUS_LABEL: Record<HpStatus, string> = {
  INACTIVE: 'Tidak aktif',
  ACTIVE: 'Aktif',
  CLOSED: 'Sudah close batch',
};

export interface FieldMonitoringRow extends FieldActivity {
  nik: string;
  name: string | null;
  jabatan: string | null;
  branchName: string | null;
  hpStatus: HpStatus;
  lastActivity: string | null;
  lastActivityAt: string | null;
  firstActivityAt: string | null;
  activeMinutes: number;
}

export interface DailyMonitoringResult {
  date: string;
  rows: FieldMonitoringRow[];
  total: FieldActivity;
}

export interface NationalRow extends FieldActivity {
  jabatan: string;
  employees: number;
  inactive: number;
}

export interface NationalResult {
  date: string;
  rows: NationalRow[];
  total: NationalRow;
}

export const emptyMetrics = (): CollectionMetrics => ({ assigned: 0, visited: 0, paidContracts: 0, targetAmount: 0, collected: 0 });

export const emptyActivity = (): FieldActivity => ({
  collectionAssigned: 0, letterAssigned: 0, ccAssigned: 0, sktAssigned: 0,
  collectionVisited: 0, letterDelivered: 0, ccDelivered: 0, installmentReceived: 0, installmentCount: 0, repossessed: 0,
});

/** Persentase realisasi terhadap target; null bila targetnya 0. */
export function pct(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}
