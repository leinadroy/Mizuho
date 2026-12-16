// Modul Mobile Setup: parameter aplikasi HP di dbo.mc_mst_mobile_setup (key/value). Bisa diubah (fitur tulis
// `mobile-setup`), kecuali key rahasia.
// Nilai key yang berisi PASSWORD/TOKEN/SECRET tidak pernah diambil dari database (lihat SECRET_KEY_PATTERN).

export const MOBILE_SETUP_KEY = 'mobile-setup';

/** Key yang nilainya rahasia: API tidak memilih nilainya sama sekali. */
export const SECRET_KEY_PATTERN = ['PASSWORD', 'TOKEN', 'SECRET', 'APIKEY', 'API_KEY'];

/**
 * Cara menampilkan nilai:
 * flag = 1 berarti ya/aktif; disabled = flag *_DISABLED (1 berarti fitur MATI, ditampilkan terbalik sebagai status fitur).
 */
export type SettingKind = 'flag' | 'disabled' | 'number' | 'text' | 'url' | 'time' | 'file' | 'version';

export const SETTING_GROUPS = [
  'Keamanan & Login', 'Kwitansi (Struk)', 'Kunjungan & LKH', 'Fitur Aplikasi HP', 'Versi Aplikasi',
  'Tautan & Kontak', 'Tampilan', 'Aplikasi Matel (Mitra SKT)', 'Lainnya',
] as const;
export type SettingGroup = (typeof SETTING_GROUPS)[number];

export interface SettingInfo {
  label: string;
  group: SettingGroup;
  kind: SettingKind;
  unit?: string;
  hint?: string;
}

const G = (group: SettingGroup, kind: SettingKind, label: string, extra: Partial<SettingInfo> = {}): SettingInfo => ({ group, kind, label, ...extra });

/** Katalog key yang dikenal; key lain tetap tampil di grup "Lainnya" dengan nama key-nya. */
export const SETTING_CATALOG: Record<string, SettingInfo> = {
  // Keamanan & Login
  DEFAULT_PASSWORD: G('Keamanan & Login', 'text', 'Default Password', { hint: 'Password awal user baru. Nilainya sengaja tidak ditampilkan.' }),
  MAX_FAILED_ATTEMPT: G('Keamanan & Login', 'number', 'Maksimum salah login', { unit: 'kali' }),
  PWD_MIN_LENGTH: G('Keamanan & Login', 'number', 'Panjang minimum password', { unit: 'karakter' }),
  PWD_PERIODIC_CHANGE_DAYS: G('Keamanan & Login', 'number', 'Periode wajib ganti password', { unit: 'hari' }),
  PWD_HAS_CAPITAL: G('Keamanan & Login', 'flag', 'Password wajib huruf besar'),
  PWD_HAS_NUMERIC: G('Keamanan & Login', 'flag', 'Password wajib angka'),
  PWD_HAS_SPECIAL_CHAR: G('Keamanan & Login', 'flag', 'Password wajib karakter khusus'),
  OTP_MINUTES: G('Keamanan & Login', 'number', 'Masa berlaku OTP', { unit: 'menit' }),
  W_IDLE_LOGOUT: G('Keamanan & Login', 'number', 'Logout otomatis saat diam', { hint: 'Nilai mentah dari aplikasi lama.' }),
  BYPASS_SN: G('Keamanan & Login', 'flag', 'Lewati cek nomor seri HP'),
  WEB_CAPTCHA_ACTIVE: G('Keamanan & Login', 'flag', 'Captcha di web monitoring'),
  WEB_LOGGING_ACTIVE: G('Keamanan & Login', 'flag', 'Log aktivitas web monitoring'),
  TOKEN_API_SKIP: G('Keamanan & Login', 'text', 'Lewati validasi token API', { hint: 'Nilainya tidak ditampilkan.' }),
  TOKEN_STATUS_API: G('Keamanan & Login', 'url', 'API status token', { hint: 'Nilainya tidak ditampilkan.' }),
  TOKEN_VALIDATOR_API: G('Keamanan & Login', 'url', 'API validasi token', { hint: 'Nilainya tidak ditampilkan.' }),

  // Kwitansi
  STRUK_TITLE: G('Kwitansi (Struk)', 'text', 'Judul kwitansi'),
  STRUK_FOOTER: G('Kwitansi (Struk)', 'text', 'Footer kwitansi'),
  STRUK_PRINT_MAX: G('Kwitansi (Struk)', 'number', 'Maksimum cetak ulang kwitansi', { unit: 'kali' }),
  STRUK_ID_PATTERN: G('Kwitansi (Struk)', 'text', 'Pola nomor kwitansi'),
  STRUK_IMAGE_DISABLED: G('Kwitansi (Struk)', 'disabled', 'Foto kwitansi tercetak'),
  DEPOSIT_MAX_RP: G('Kwitansi (Struk)', 'number', 'Maksimum uang dibawa kolektor', { unit: 'Rp' }),

  // Kunjungan & LKH
  ABSENCE_RADIUS_METERS: G('Kunjungan & LKH', 'number', 'Met Tolerance (radius GPS kunjungan)', { unit: 'meter', hint: 'Jarak maksimum dari alamat nasabah agar kunjungan dianggap sesuai.' }),
  ABSENCE_NEARBY: G('Kunjungan & LKH', 'flag', 'Wajib dekat lokasi saat kunjungan'),
  MAX_PTP_DAYS: G('Kunjungan & LKH', 'number', 'Days of SPJB (maks. janji bayar)', { unit: 'hari' }),
  CLOSE_BATCH_HHMM: G('Kunjungan & LKH', 'time', 'Jam close batch'),
  LDV_EXPIRY_DAYS: G('Kunjungan & LKH', 'number', 'Masa berlaku LKH di HP', { unit: 'hari' }),
  LDV_ALIAS: G('Kunjungan & LKH', 'text', 'Sebutan LKH di aplikasi'),
  LDV_CORE_MODEL: G('Kunjungan & LKH', 'text', 'Model data LKH dari sistem inti'),
  LDV_DOC_MATCH: G('Kunjungan & LKH', 'flag', 'Dokumen harus cocok dengan LKH (LDV)'),
  LKH_DOC_MATCH: G('Kunjungan & LKH', 'flag', 'Dokumen harus cocok dengan LKH'),
  CC_AGE_DAYS: G('Kunjungan & LKH', 'number', 'Umur penugasan CC', { unit: 'hari' }),
  PERSONAL_PHONE_REQUIRED_CSV: G('Kunjungan & LKH', 'text', 'Parameter yang wajib isi no. HP nasabah', { hint: 'Daftar kode, dipisah koma.' }),
  POTENSI_INCENTIVE_DESC: G('Kunjungan & LKH', 'text', 'Keterangan insentif potensi'),
  GO_TITLE: G('Kunjungan & LKH', 'text', 'Judul konfirmasi berangkat'),
  GO_CONFIRMATION: G('Kunjungan & LKH', 'text', 'Teks konfirmasi berangkat'),

  // Fitur aplikasi HP (flag *_DISABLED: 1 = fitur dimatikan)
  CHANGE_ADDR_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Ubah alamat nasabah'),
  COLL_FEE_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Biaya tagih (collection fee)'),
  DOCUMENTS_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Menu dokumen (SP/CC)'),
  DRIVING_ROUTE_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Rute perjalanan'),
  LDV_HISTORY_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Riwayat LKH'),
  MESSAGING_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Pesan'),
  PAYMENT_ENTRI_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Input pembayaran'),
  PAYMENT_HISTORY_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Riwayat pembayaran'),
  PENALTY_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Denda'),
  REPO_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Penarikan unit (repo)'),
  TRANSFER_CASH2BANK_DISABLED: G('Fitur Aplikasi HP', 'disabled', 'Setor tunai ke bank'),

  // Versi
  VERSION_COLL: G('Versi Aplikasi', 'version', 'Aplikasi kolektor'),
  VERSION_COLL_FL_ANDROID: G('Versi Aplikasi', 'version', 'Kolektor (Android)'),
  VERSION_COLL_FL_ANDROID_ARM32: G('Versi Aplikasi', 'version', 'Kolektor (Android ARM32)'),
  VERSION_COLL_FL_ANDROID_ARM64: G('Versi Aplikasi', 'version', 'Kolektor (Android ARM64)'),
  VERSION_COLL_FL_ANDROID_X86_64: G('Versi Aplikasi', 'version', 'Kolektor (Android x86_64)'),
  VERSION_SPV: G('Versi Aplikasi', 'version', 'Aplikasi supervisor'),
  VERSION_SPV_FL_ANDROID: G('Versi Aplikasi', 'version', 'Supervisor (Android)'),

  // Tautan & kontak
  CALL_CENTER: G('Tautan & Kontak', 'text', 'Call center'),
  EMAIL_CENTER: G('Tautan & Kontak', 'text', 'Email layanan'),
  URL_MEDIA: G('Tautan & Kontak', 'url', 'URL media (foto & file)'),
  URL_ROUTES: G('Tautan & Kontak', 'url', 'URL layanan rute'),
  URL_ONLINE_HELP: G('Tautan & Kontak', 'url', 'Bantuan online'),
  URL_ONLINE_HELP_COLL: G('Tautan & Kontak', 'url', 'Bantuan online kolektor'),
  URL_ONLINE_HELP_SPV: G('Tautan & Kontak', 'url', 'Bantuan online supervisor'),
  URL_ONLINE_HELP_MATEL: G('Tautan & Kontak', 'url', 'Bantuan online Matel'),

  // Tampilan
  LOGO_DARK_RECT_FILE: G('Tampilan', 'file', 'Logo persegi panjang (gelap)'),
  LOGO_LIGHT_RECT_FILE: G('Tampilan', 'file', 'Logo persegi panjang (terang)'),
  LOGO_SQUARE_FILE: G('Tampilan', 'file', 'Logo persegi'),
  LOGO_PRINT_THERMAL_FILE: G('Tampilan', 'file', 'Logo cetak printer thermal'),
  WATERMARK_COPYRIGHT: G('Tampilan', 'text', 'Watermark hak cipta'),

  // Matel (aplikasi mitra eksekutor SKT)
  MATEL_MOBILE_TITLE: G('Aplikasi Matel (Mitra SKT)', 'text', 'Judul aplikasi'),
  MATEL_OTP_MINUTES: G('Aplikasi Matel (Mitra SKT)', 'number', 'Masa berlaku OTP', { unit: 'menit' }),
  MATEL_SKT_EXPIRED_MAX_HOURS: G('Aplikasi Matel (Mitra SKT)', 'number', 'Batas SKT kedaluwarsa', { unit: 'jam' }),
  MATEL_SKT_WARNING_MAX_HOURS: G('Aplikasi Matel (Mitra SKT)', 'number', 'Peringatan SKT hampir kedaluwarsa', { unit: 'jam' }),
  MATEL_UPDATE_APK_MSG: G('Aplikasi Matel (Mitra SKT)', 'text', 'Pesan update aplikasi'),
  VERSION_MATEL_FL_ANDROID: G('Aplikasi Matel (Mitra SKT)', 'version', 'Versi (Android)'),
  VERSION_MATEL_FL_ANDROID_ARM32: G('Aplikasi Matel (Mitra SKT)', 'version', 'Versi (Android ARM32)'),
  VERSION_MATEL_FL_ANDROID_ARM64: G('Aplikasi Matel (Mitra SKT)', 'version', 'Versi (Android ARM64)'),
  VERSION_MATEL_FL_ANDROID_X86_64: G('Aplikasi Matel (Mitra SKT)', 'version', 'Versi (Android x86_64)'),
};

export function settingInfo(key: string): SettingInfo {
  return SETTING_CATALOG[key] ?? { label: key, group: 'Lainnya', kind: 'text' };
}

/** Satu baris pengaturan. `masked` = nilai rahasia, tidak diambil dari database. */
export interface MobileSetting {
  key: string;
  value1: string | null;
  value2: string | null;
  value3: string | null;
  masked: boolean;
  updatedAt: string | null;
  effectiveAt: string | null;
}

export interface MobileSettingInput {
  value1: string;
}

/** Cek nilai baru sesuai jenis parameter; mengembalikan pesan error atau null. Dipakai API dan form web. */
export function checkSettingValue(kind: SettingKind, value1: string): string | null {
  const v = value1.trim();
  if ((kind === 'flag' || kind === 'disabled') && v !== '0' && v !== '1') return 'Nilai harus 0 atau 1.';
  if (kind === 'number' && v !== '' && !/^-?\d+(\.\d+)?$/.test(v)) return 'Nilai harus angka.';
  if (kind === 'time' && v !== '' && !/^([01]\d|2[0-3])[0-5]\d$/.test(v)) return 'Format jam HHMM, mis. 0730.';
  return null;
}

/**
 * Kunci yang bisa diubah di Mobile Setup aplikasi lama (MasterMobileConfig), hanya value1 (keputusan user 2026-12-16:
 * batasi seperti aplikasi lama). DEFAULT_PASSWORD termasuk, tetapi tetap tidak bisa diubah dari Mizuho karena nilainya
 * rahasia (tidak pernah dibaca).
 */
export const EDITABLE_SETTING_KEYS = [
  'MAX_PTP_DAYS', 'STRUK_PRINT_MAX', 'STRUK_TITLE', 'STRUK_FOOTER', 'PWD_MIN_LENGTH', 'PWD_PERIODIC_CHANGE_DAYS',
  'MAX_FAILED_ATTEMPT', 'PWD_HAS_CAPITAL', 'PWD_HAS_NUMERIC', 'PWD_HAS_SPECIAL_CHAR', 'DEFAULT_PASSWORD', 'WEB_MET_TOLERANCE_METER',
] as const;

/** Bisa diubah dari Mizuho: ada di daftar aplikasi lama dan bukan rahasia. */
export const isEditableSettingKey = (key: string) =>
  (EDITABLE_SETTING_KEYS as readonly string[]).includes(key) && !isSecretSettingKey(key);

/** Key rahasia (nilai tidak pernah dibaca, jadi juga tidak bisa diubah lewat Mizuho). */
export const isSecretSettingKey = (key: string) => SECRET_KEY_PATTERN.some((w) => key.toUpperCase().includes(w));
