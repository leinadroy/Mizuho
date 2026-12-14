// Modul Report: laporan dari database aplikasi lama (HANYA BACA), tampil sebagai tabel dan bisa diunduh sebagai Excel.
// Definisi di sini dipakai bersama: API (query + file Excel) dan web (filter + kolom tabel), supaya isinya selalu sama.

export type ReportColumnType = 'text' | 'date' | 'datetime' | 'money' | 'number';

export interface ReportColumn {
  /** Alias kolom di hasil query API. */
  key: string;
  label: string;
  type?: ReportColumnType;
  /** Bisa diurutkan (alias ini masuk daftar sort yang diizinkan di API). */
  sortable?: boolean;
  /** Disembunyikan di tabel web secara bawaan (tetap ada di Excel dan bisa ditampilkan lewat tombol Kolom). */
  hidden?: boolean;
}

export type ReportFilter = 'branch' | 'collector' | 'dateFrom' | 'dateTo' | 'docType' | 'photoType';

export interface ReportDef {
  slug: string;
  /** Key menu untuk hak akses. */
  key: string;
  title: string;
  description: string;
  filters: ReportFilter[];
  /** Label filter tanggal, mis. "Tgl LKH". */
  dateLabel?: string;
  /** Laporan baru dijalankan setelah kolektor dipilih (tabel sumbernya sangat besar). */
  requiresCollector?: boolean;
  /** Pilihan filter jenis dokumen / jenis foto. */
  choices?: string[];
  searchPlaceholder: string;
  columns: ReportColumn[];
  defaultSort: string;
}

/** Jumlah baris maksimum dalam satu file Excel. */
export const REPORT_EXPORT_LIMIT = 50_000;

const PHOTO_COLUMNS: ReportColumn[] = [
  { key: 'collNik', label: 'NIK Kolektor', hidden: true },
  { key: 'collName', label: 'Kolektor', sortable: true },
  { key: 'branchName', label: 'Cabang', hidden: true },
  { key: 'latitude', label: 'Latitude' },
  { key: 'longitude', label: 'Longitude' },
];

export const REPORTS: ReportDef[] = [
  {
    slug: 'lkh', key: 'report-lkh', title: 'LKH Report',
    description: 'Kontrak di LKH kolektor beserta hasil kunjungan, janji bayar, dan pembayaran.',
    filters: ['branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl LKH',
    searchPlaceholder: 'Cari LKH / kontrak / customer…', defaultSort: 'lkhDate',
    columns: [
      { key: 'lkhDate', label: 'Tgl LKH', type: 'date', sortable: true },
      { key: 'lkhNo', label: 'No. LKH', sortable: true },
      { key: 'lkhStatus', label: 'Status LKH' },
      { key: 'branchName', label: 'Cabang', hidden: true },
      { key: 'collNik', label: 'NIK Kolektor', hidden: true },
      { key: 'collName', label: 'Kolektor', sortable: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer', sortable: true },
      { key: 'ovd', label: 'OVD (hari)', type: 'number', sortable: true },
      { key: 'dueDate', label: 'Due Date', type: 'date', hidden: true },
      { key: 'ambc', label: 'AMBC', type: 'money', sortable: true },
      { key: 'ac', label: 'AC', type: 'money', hidden: true },
      { key: 'parameter', label: 'Parameter', sortable: true },
      { key: 'parameterDesc', label: 'Keterangan Parameter', hidden: true },
      { key: 'promiseDate', label: 'Tgl Janji Bayar', type: 'date' },
      { key: 'paid', label: 'Dibayar', type: 'money', sortable: true },
      { key: 'receiptNo', label: 'No. Kwitansi' },
      { key: 'visitedAt', label: 'Waktu Kunjungan', type: 'datetime', hidden: true },
    ],
  },
  {
    slug: 'assignment', key: 'report-assignment', title: 'Assignment Report',
    description: 'Penugasan kontrak ke kolektor (isi LKH dari sistem inti) beserta data tagihan dan alamat nasabah.',
    filters: ['branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl LKH',
    searchPlaceholder: 'Cari kontrak / customer / LKH…', defaultSort: 'lkhDate',
    columns: [
      { key: 'lkhDate', label: 'Tgl LKH', type: 'date', sortable: true },
      { key: 'lkhNo', label: 'No. LKH', sortable: true },
      { key: 'branchName', label: 'Cabang', hidden: true },
      { key: 'collNik', label: 'NIK Kolektor', hidden: true },
      { key: 'collName', label: 'Kolektor', sortable: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer', sortable: true },
      { key: 'address', label: 'Alamat Tagih' },
      { key: 'phone', label: 'No. HP', hidden: true },
      { key: 'unit', label: 'Unit', hidden: true },
      { key: 'tenor', label: 'Tenor', type: 'number', hidden: true },
      { key: 'instNo', label: 'Angsuran Ke', type: 'number', hidden: true },
      { key: 'installment', label: 'Angsuran', type: 'money', sortable: true },
      { key: 'ovd', label: 'OVD (hari)', type: 'number', sortable: true },
      { key: 'dueDate', label: 'Due Date', type: 'date', sortable: true },
      { key: 'ambc', label: 'AMBC', type: 'money', sortable: true },
      { key: 'ac', label: 'AC', type: 'money', hidden: true },
      { key: 'outstanding', label: 'Outstanding Pokok', type: 'money', hidden: true },
      { key: 'bucket', label: 'Bucket', hidden: true },
    ],
  },
  {
    slug: 'sent-documents', key: 'report-documents', title: 'Sent Documents',
    description: 'Dokumen yang diantar kolektor: Surat Peringatan (SP), Copy Contract (CC), dan SKT.',
    filters: ['docType', 'branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl kirim',
    choices: ['SP', 'CC', 'SKT'],
    searchPlaceholder: 'Cari no. dokumen / kontrak / customer…', defaultSort: 'sendDate',
    columns: [
      { key: 'docType', label: 'Jenis', sortable: true },
      { key: 'docNo', label: 'No. Dokumen', sortable: true },
      { key: 'sendDate', label: 'Tgl Kirim', type: 'datetime', sortable: true },
      { key: 'lkhNo', label: 'No. LKH', hidden: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer', sortable: true },
      { key: 'collNik', label: 'NIK Kolektor', hidden: true },
      { key: 'collName', label: 'Kolektor', sortable: true },
      { key: 'branchName', label: 'Cabang', sortable: true },
      { key: 'receivedBy', label: 'Diterima Oleh' },
      { key: 'docStatus', label: 'Status', sortable: true },
    ],
  },
  {
    slug: 'collector-location', key: 'report-location', title: 'Field Collector Location',
    description: 'Riwayat posisi GPS kolektor lapangan. Pilih kolektor dulu; datanya sangat banyak.',
    filters: ['branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tanggal', requiresCollector: true,
    searchPlaceholder: 'Cari…', defaultSort: 'at',
    columns: [
      { key: 'at', label: 'Waktu', type: 'datetime', sortable: true },
      { key: 'collNik', label: 'NIK Kolektor' },
      { key: 'collName', label: 'Kolektor' },
      { key: 'branchName', label: 'Cabang' },
      { key: 'latitude', label: 'Latitude' },
      { key: 'longitude', label: 'Longitude' },
    ],
  },
  {
    slug: 'location-photo', key: 'report-photo-location', title: 'Location Photo',
    description: 'Foto kunjungan kolektor (rumah, debitur, unit, tanda terima SP, SPJB) beserta lokasi dan jaraknya dari alamat nasabah.',
    filters: ['photoType', 'branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl foto',
    choices: ['Photo On Arrival', 'Sebrang Rumah', 'Collector & Debitur', 'Unit', 'Tanda Terima SP sudah di TTD', 'SPJB', 'Struk Tercetak', 'Bukti Transfer'],
    searchPlaceholder: 'Cari LKH / kontrak / customer…', defaultSort: 'takenAt',
    columns: [
      { key: 'takenAt', label: 'Waktu Foto', type: 'datetime', sortable: true },
      { key: 'label', label: 'Jenis Foto', sortable: true },
      { key: 'lkhNo', label: 'No. LKH', sortable: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer' },
      ...PHOTO_COLUMNS,
      { key: 'distance', label: 'Jarak (m)', type: 'number', sortable: true },
      { key: 'distanceStatus', label: 'Status Jarak' },
      { key: 'filename', label: 'Nama File', hidden: true },
    ],
  },
  {
    slug: 'cc-photo', key: 'report-photo-cc', title: 'CC Photo',
    description: 'Foto pengantaran Copy Contract (CC): foto datang, rumah, debitur, dan tanda terima CC.',
    filters: ['branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl foto',
    searchPlaceholder: 'Cari no. CC / kontrak / customer…', defaultSort: 'takenAt',
    columns: [
      { key: 'takenAt', label: 'Waktu Foto', type: 'datetime', sortable: true },
      { key: 'label', label: 'Jenis Foto', sortable: true },
      { key: 'ccNo', label: 'No. CC', sortable: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer' },
      ...PHOTO_COLUMNS,
      { key: 'distance', label: 'Jarak (m)', type: 'number', sortable: true },
      { key: 'filename', label: 'Nama File', hidden: true },
    ],
  },
  {
    slug: 'skt-photo', key: 'report-photo-skt', title: 'SKT Photo',
    description: 'Foto penarikan unit (SKT) oleh eksekutor internal dan mitra eksternal: unit, interior, BASTK.',
    filters: ['branch', 'collector', 'dateFrom', 'dateTo'], dateLabel: 'Tgl foto',
    searchPlaceholder: 'Cari no. SKT / kontrak / customer…', defaultSort: 'takenAt',
    columns: [
      { key: 'takenAt', label: 'Waktu Foto', type: 'datetime', sortable: true },
      { key: 'label', label: 'Jenis Foto', sortable: true },
      { key: 'sktNo', label: 'No. SKT', sortable: true },
      { key: 'contractNo', label: 'No. Kontrak', sortable: true },
      { key: 'custName', label: 'Nama Customer' },
      { key: 'executor', label: 'Eksekutor', sortable: true },
      ...PHOTO_COLUMNS,
      { key: 'filename', label: 'Nama File', hidden: true },
    ],
  },
];

export const REPORT_KEYS = REPORTS.map((r) => r.key);

export function reportBySlug(slug: string): ReportDef | undefined {
  return REPORTS.find((r) => r.slug === slug);
}
