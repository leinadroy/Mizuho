import { ArgumentsHost, Catch, Logger, ServiceUnavailableException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

// Kode error koneksi: Prisma (P1001/P1002/P1017/P2024; P2010/P2039 = error dari driver adapter) dan driver mssql/tedious.
const PRISMA_CONN = new Set(['P1001', 'P1002', 'P1017', 'P2024']);
const CONN_PATTERN = /ESOCKET|ETIMEOUT|ECONNCLOSED|ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|Failed to connect|Connection lost|Connection is closed/i;

/** Database tidak bisa dihubungi → 503 dengan pesan jelas, bukan 500 "Internal server error". */
export function isDbUnavailable(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const err = e as { code?: unknown; message?: unknown; meta?: unknown };
  if (typeof err.code === 'string' && PRISMA_CONN.has(err.code)) return true;
  if (typeof err.code === 'string' && CONN_PATTERN.test(err.code)) return true;
  return CONN_PATTERN.test(`${String(err.message ?? '')} ${JSON.stringify(err.meta ?? {})}`);
}

@Catch()
export class DbUnavailableFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('Database');

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() === 'http' && isDbUnavailable(exception)) {
      this.logger.error(`Database tidak bisa dihubungi: ${String((exception as Error).message ?? '').split('\n').filter(Boolean).pop()}`);
      return super.catch(new ServiceUnavailableException('Database tidak bisa dihubungi. Cek apakah SQL Server menyala, lalu coba lagi.'), host);
    }
    return super.catch(exception, host);
  }
}
