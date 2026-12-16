// Modul Administrator: data dibaca dari database aplikasi lama, saat ini HANYA BACA.
// Kolom password user lama tidak pernah diambil.

export const ADMINISTRATOR_KEYS = ['legacy-users', 'arh', 'cancel-approve'] as const;

export interface LegacyRoleOption {
  code: string;
  name: string;
}

export interface AdministratorOptions {
  roles: LegacyRoleOption[];
  branches: { id: string; name: string }[];
}

/** User aplikasi lama (HP & web), tabel mc_mst_users. */
export interface LegacyUserRow {
  userId: string;
  nik: string | null;
  name: string | null;
  branchId: string | null;
  branchName: string | null;
  role: string | null;
  roleName: string | null;
  jabatan: string | null;
  email: string | null;
  spvNik: string | null;
  spvName: string | null;
  active: boolean;
  failedAttempt: number | null;
  lastChangePwd: string | null;
}

export interface ArhRow {
  nik: string;
  name: string | null;
  branchName: string | null;
  email: string | null;
  collectors: number;
}

export interface ArhDetail {
  arh: ArhRow;
  collectors: LegacyUserRow[];
  /** Saklar tulis fitur `arh` (LEGACY_WRITE_ENABLED) aktif di server. */
  writeEnabled: boolean;
}

/** Kolektor (CRC) yang bisa dipilih di Edit Collectors ARH, beserta ARH-nya sekarang. */
export interface ArhCandidate {
  nik: string;
  name: string | null;
  branchName: string | null;
  active: boolean;
  arhNik: string | null;
  arhName: string | null;
}

/** Data karyawan ARH yang bisa diubah lewat tombol Edit (mc_mst_users). */
export interface ArhProfile {
  nik: string;
  userId: string;
  name: string;
  email: string;
  branchId: string;
  mobilePhone: string;
  jabatan: string;
  active: boolean;
}

/** `jabatan` diabaikan API: selalu = deskripsi role ARH. */
export type ArhProfileInput = Omit<ArhProfile, 'nik' | 'userId' | 'jabatan'> & { jabatan?: string };

export interface ArhSaveResult {
  added: number;
  removed: number;
}

export const CANCEL_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED'] as const;
export type CancelStatus = (typeof CANCEL_STATUSES)[number];
export const CANCEL_STATUS_LABEL: Record<CancelStatus, string> = {
  REQUESTED: 'Menunggu approval',
  APPROVED: 'Disetujui (batal)',
  REJECTED: 'Ditarik SPV',
};

/** Pengajuan batal kwitansi (diajukan supervisor, disetujui administrator). */
export interface CancelRequestRow {
  lkhNo: string;
  lkhDate: string | null;
  branchName: string | null;
  collNik: string | null;
  collName: string | null;
  contractNo: string;
  custName: string | null;
  receiptNo: string | null;
  amount: number;
  status: CancelStatus;
  spvNik: string | null;
  spvName: string | null;
  adminNik: string | null;
  requestedAt: string | null;
  decidedAt: string | null;
  comments: string | null;
}

/** Data user aplikasi lama yang bisa diubah (User Access Manager → Edit). Tanpa kolom password. */
export interface LegacyUserProfile {
  userId: string;
  nik: string;
  name: string;
  email: string;
  branchId: string;
  mobilePhone: string;
  jabatan: string;
  role: string;
  spvNik: string;
  /** Nama atasan (spv_name), hanya untuk tampilan. */
  spvName: string | null;
  active: boolean;
  failedAttempt: number;
}

/** `jabatan` diabaikan API: selalu = deskripsi role. */
export type LegacyUserInput = Omit<LegacyUserProfile, 'userId' | 'nik' | 'failedAttempt' | 'spvName' | 'jabatan'> & { jabatan?: string };

/** Tambah user: karyawan dari master karyawan (NIK, nama, cabang diambil dari sana) + isian lainnya. */
export interface LegacyUserCreate {
  nik: string;
  role: string;
  email: string;
  mobilePhone: string;
  /** Diabaikan API: selalu = deskripsi role. */
  jabatan?: string;
  spvNik: string;
}

/** Karyawan di vmf_mst_employee yang belum punya user. */
export interface EmployeeOption {
  nik: string;
  name: string | null;
  branchId: string | null;
  branchName: string | null;
  job: string | null;
}

/** Calon atasan (SPV/ARH) untuk kolom Supervisor/ARH. */
export interface SupervisorOption {
  nik: string;
  name: string | null;
  role: string | null;
  branchName: string | null;
}
