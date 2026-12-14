import { PrismaMssql } from '@prisma/adapter-mssql';

/**
 * Driver adapter Prisma untuk SQL Server (paket `mssql`/tedious).
 * DATABASE_URL memakai format Prisma `sqlserver://HOST:PORT;database=…;user=…;password=…;encrypt=true`,
 * yang dibaca langsung oleh adapter dan juga oleh Prisma CLI (prisma.config.ts).
 */
export function createAdapter(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL belum diisi di apps/api/.env (contoh di .env.example).');
  return new PrismaMssql(url);
}
