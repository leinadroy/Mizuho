import { Injectable } from '@nestjs/common';
import { SECRET_KEY_PATTERN, type MobileSetting } from '@mizuho/shared';
import { dt, LegacyDbService, raw, sql } from '../../legacy/legacy-db.service.js';

/** Kondisi SQL: key berisi kata rahasia (PASSWORD, TOKEN, …). Pola konstan dari kode, bukan dari request. */
const SECRET = raw(SECRET_KEY_PATTERN.map((w) => `UPPER(keyname) LIKE '%${w}%'`).join(' OR '));

/**
 * Parameter aplikasi HP dari dbo.mc_mst_mobile_setup (baca saja). Nilai key rahasia tidak pernah dipilih dari
 * database, jadi tidak bisa bocor lewat API maupun log. Perubahan nilai masih dilakukan di aplikasi lama.
 */
@Injectable()
export class MobileSetupService {
  constructor(private readonly db: LegacyDbService) {}

  async list(): Promise<MobileSetting[]> {
    const rows = await this.db.query<MobileSetting & { masked: number | boolean }>(sql`
      SELECT keyname AS [key],
        CASE WHEN ${SECRET} THEN NULL ELSE value1 END AS value1,
        CASE WHEN ${SECRET} THEN NULL ELSE value2 END AS value2,
        CASE WHEN ${SECRET} THEN NULL ELSE value3 END AS value3,
        CASE WHEN ${SECRET} THEN 1 ELSE 0 END AS masked,
        ${dt('lastupdate_timestamp')} AS updatedAt, ${dt('effective_timestamp')} AS effectiveAt
      FROM dbo.mc_mst_mobile_setup ORDER BY keyname`);
    return rows.map((r) => ({ ...r, masked: Boolean(r.masked) }));
  }
}
