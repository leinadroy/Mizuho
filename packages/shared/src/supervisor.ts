// Modul Supervisor: data dibaca dari database aplikasi lama, saat ini HANYA BACA.
// Tanggal dikirim sebagai teks waktu lokal server lama: 'YYYY-MM-DD' atau 'YYYY-MM-DD HH:MM:SS'.

/** Key menu tiap halaman Supervisor (lihat menu.ts). */
export const SUPERVISOR_KEYS = [
  'collector-monitoring',
  'approve-lkh',
  'approve-cc',
  'approve-skt',
  'collector-position',
  'documents',
  'cancel-receipt',
] as const;

export interface BranchOption {
  id: string;
  name: string;
}

export interface CollectorOption {
  nik: string;
  name: string;
  branchId: string | null;
  role: string | null;
}

export interface SupervisorOptions {
  branches: BranchOption[];
  collectors: CollectorOption[];
}

/** Collector Monitoring: satu baris = satu kontrak di LKH. */
export interface MonitoringRow {
  lkhNo: string;
  lkhDate: string | null;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  contractNo: string;
  custName: string | null;
  ambc: number;
  ac: number;
  ovd: number | null;
  dueDate: string | null;
  parameter: string | null;
  timeIn: string | null;
  timeOut: string | null;
  paid: number | null;
}

export const LKH_STATUSES = ['NEED_APPROVAL', 'APPROVED', 'OPEN'] as const;
export type LkhStatus = (typeof LKH_STATUSES)[number];
export const LKH_STATUS_LABEL: Record<LkhStatus, string> = {
  NEED_APPROVAL: 'Need Approval',
  APPROVED: 'Approved',
  OPEN: 'Belum close batch',
};

export interface LkhRow {
  lkhNo: string;
  lkhDate: string | null;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  status: LkhStatus;
  dataStatus: string | null;
  closeBatchDate: string | null;
  totalContracts: number;
  visited: number;
}

export interface LkhContractRow {
  contractNo: string;
  custName: string | null;
  parameter: string | null;
  parameterDesc: string | null;
  promiseDate: string | null;
  ambc: number;
  dueDate: string | null;
  paid: number | null;
  receiptNo: string | null;
  visited: boolean;
  /** Panjang SPV_comments (trim); null bila belum ada baris rvcoll. */
  spvCommentLen: number | null;
}

/** Surat peringatan (vmf_in_sp_detail) satu kontrak LKH. */
export interface LkhSpLetter {
  letterNo: string;
  cldNo: string | null;
  sentDate: string | null;
  remarks: string;
}

/** Isi popup Kronologi/SP satu kontrak LKH (LKHDetailPopup lama). */
export interface LkhComment {
  lkhNo: string;
  contractNo: string;
  custName: string | null;
  /** LKH sudah APP: tidak bisa diubah. */
  approved: boolean;
  /** Kontrak ada di vmf_in_lkh_detail (dikunjungi). */
  visited: boolean;
  /** Ada baris vmf_trn_rvcoll_comment (tanpa itu belum bisa diisi dari Mizuho). */
  hasRow: boolean;
  /** WEBMON_SPV_COMMENT_MIN_CHAR (default 40). */
  minChar: number;
  notes: string | null;
  spvComment: string | null;
  whoMet: string | null;
  delqCode: string | null;
  classCode: string | null;
  actionPlan: string | null;
  promiseDate: string | null;
  revisitDate: string | null;
  newPhone: string | null;
  sp: LkhSpLetter | null;
  spk: LkhSpLetter | null;
}

export interface LkhDetail {
  header: LkhRow;
  contracts: LkhContractRow[];
  /** WEBMON_SPV_COMMENT_MIN_CHAR (default 40). */
  spvMinChar: number;
}

export const CC_STATUSES = ['ON_PROGRESS', 'NEED_APPROVAL', 'APPROVED'] as const;
export type CcStatus = (typeof CC_STATUSES)[number];
export const CC_STATUS_LABEL: Record<CcStatus, string> = {
  ON_PROGRESS: 'On Progress',
  NEED_APPROVAL: 'Need Approval',
  APPROVED: 'Approved',
};

export interface CcRow {
  ccId: string;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  createdAt: string | null;
  contractNo: string;
  custName: string | null;
  sendDate: string | null;
  receivedBy: string | null;
  delivered: boolean | null;
  remarks: string | null;
  status: CcStatus;
}

export const SKT_STATUSES = ['NEED APPROVAL', 'ON PROGRESS', 'APPROVED', 'EXPIRED', 'FAILED'] as const;
export type SktStatus = (typeof SKT_STATUSES)[number] | '-';

export interface SktRow {
  sktNo: string;
  collateralNo: string | null;
  branchName: string | null;
  contractNo: string | null;
  custName: string | null;
  effectiveDate: string | null;
  expiredDate: string | null;
  executor: string | null;
  staffExecutor: string | null;
  repoStatus: string | null;
  status: SktStatus;
  source: 'INTERNAL' | 'EXTERNAL';
  ovdDays: number | null;
}

export type PositionMode = 'last' | 'history';

export interface PositionRow {
  collNik: string;
  collName: string | null;
  branchName: string | null;
  at: string | null;
  latitude: string | null;
  longitude: string | null;
}

export const DOC_TYPES = ['CC', 'SP1', 'SP2', 'SP3', 'SPK'] as const;

export interface DocumentRow {
  docType: string;
  docNo: string;
  lkhNo: string | null;
  contractNo: string;
  custName: string | null;
  collNik: string | null;
  collName: string | null;
  branchName: string | null;
  sendDate: string | null;
  receivedBy: string | null;
  validated: boolean;
}

export const RECEIPT_STATUSES = ['ACTIVE', 'REQUESTED', 'CANCELLED', 'REJECTED'] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];
export const RECEIPT_STATUS_LABEL: Record<ReceiptStatus, string> = {
  ACTIVE: 'Aktif',
  REQUESTED: 'Diajukan batal',
  CANCELLED: 'Dibatalkan',
  REJECTED: 'Pengajuan ditarik',
};

export interface ReceiptRow {
  lkhNo: string;
  lkhDate: string | null;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  contractNo: string;
  custName: string | null;
  receiptNo: string;
  amount: number;
  cashBank: string | null;
  paidAt: string | null;
  status: ReceiptStatus;
  cancelledBy: string | null;
  /** Catatan batal (cancelled_comments). */
  comments: string | null;
  /** Boleh diajukan batal: LKH belum close batch / APP, bukan transfer, belum direkon. */
  canRequest: boolean;
}
