// Modul Cashier: rekonsiliasi setoran kolektor, dibaca dari database aplikasi lama (HANYA BACA).

export const CASHIER_KEYS = ['cashier-reconcile'] as const;

export const RECON_STATUSES = ['PENDING', 'RECONCILED', 'CANCELLED'] as const;
export type ReconStatus = (typeof RECON_STATUSES)[number];
export const RECON_STATUS_LABEL: Record<ReconStatus, string> = {
  PENDING: 'Belum rekon',
  RECONCILED: 'Sudah rekon',
  CANCELLED: 'Kwitansi batal',
};

/** Satu kwitansi kolektor beserta hasil rekon kasirnya (dbo.vmf_trn_reconcile), bila sudah ada. */
export interface ReconcileRow {
  status: ReconStatus;
  lkhNo: string;
  lkhDate: string | null;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  contractNo: string;
  custName: string | null;
  receiptNo: string | null;
  cashBank: string | null;
  parameter: string | null;
  parameterDesc: string | null;
  ambc: number | null;
  /** Diterima kolektor (kwitansi). */
  receivedAmt: number;
  paidAt: string | null;
  /** Diterima kasir saat rekon. */
  reconAmount: number | null;
  difference: number | null;
  notes: string | null;
  cashierNo: string | null;
  reconciledAt: string | null;
}

export interface ReconcileSummary {
  receipts: number;
  cash: number;
  bank: number;
  received: number;
  reconciled: number;
  reconAmount: number;
  difference: number;
}
