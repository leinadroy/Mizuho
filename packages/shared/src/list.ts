/** Parameter list standar yang diterima semua endpoint list di API (paging, sort, search di server). */
export interface ListParams {
  page?: number;
  pageSize?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  search?: string;
}

/** Format response list standar: `{ data, total, page, pageSize }`. */
export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 200;

/** Status API dan koneksi database (`GET /api/health`). */
export interface HealthResponse {
  status: 'ok';
  database: 'ok' | 'error';
  message?: string;
}
