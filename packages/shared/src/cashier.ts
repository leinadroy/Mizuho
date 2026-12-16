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

/** Satu kwitansi dalam rekon per LKH. */
export interface ReconcileLkhItem {
  contractNo: string;
  receiptNo: string | null;
  custName: string | null;
  /** Nominal kwitansi (received_amt) → Cash_Amount. */
  received: number;
  ambc: number;
  cashBank: 'CASH' | 'BANK' | null;
  /** Jumlah dari kasir (diff_value), bila sudah direkon. */
  corrAmount: number | null;
  notes: string | null;
}

/** Data rekon satu LKH + sesi kasir user (OPEN hari ini). */
export interface ReconcileLkh {
  lkhNo: string;
  collNik: string | null;
  collName: string | null;
  branchName: string | null;
  /** vmf_in_lkh_header.Flag_Recon = 1. */
  reconciled: boolean;
  /** App_Status = 'APP'. */
  approved: boolean;
  /** Setoran transfer pertama LKH (vmf_trn_transfer.balance_cash / balance_bank). */
  transferCash: number;
  transferBank: number;
  cashierNo: string | null;
  items: ReconcileLkhItem[];
}

/** Data Tanda Terima (PrintTandaTerima lama). */
export interface ReceiptPrint extends ReconcileLkh {
  cashierId: string;
  cashierName: string | null;
  printedAt: string;
}
