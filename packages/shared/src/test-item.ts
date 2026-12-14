/** Baris tabel uji `TestItem` (halaman /test). */
export interface TestItem {
  id: number;
  name: string;
  note: string | null;
  amount: number;
  createdAt: string;
}

export interface CreateTestItem {
  name: string;
  note?: string;
  amount?: number;
}

/** Kolom yang boleh dipakai untuk sort di GET /api/test-items. */
export const TEST_ITEM_SORTS = ['id', 'name', 'amount', 'createdAt'] as const;
