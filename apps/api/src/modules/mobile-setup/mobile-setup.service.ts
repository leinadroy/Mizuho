import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { checkSettingValue, isEditableSettingKey, isSecretSettingKey, SECRET_KEY_PATTERN, settingInfo, type MobileSetting, type MobileSettingInput } from '@mizuho/shared';
import { dt, LegacyDbService, legacyWriteEnabled, raw, sql } from '../../legacy/legacy-db.service.js';

/** Kondisi SQL: key berisi kata rahasia (PASSWORD, TOKEN, …). Pola konstan dari kode, bukan dari request. */
const SECRET = raw(SECRET_KEY_PATTERN.map((w) => `UPPER(keyname) LIKE '%${w}%'`).join(' OR '));

/**
 * Parameter aplikasi HP dari dbo.mc_mst_mobile_setup. Nilai key rahasia tidak pernah dipilih dari database, jadi tidak
 * bisa bocor lewat API maupun log, dan juga tidak bisa diubah lewat Mizuho. Ubah nilai: fitur tulis `mobile-setup`.
 */
@Injectable()
export class MobileSetupService {
  private readonly logger = new Logger('MobileSetup');

  constructor(private readonly db: LegacyDbService) {}

  writeEnabled() {
    return { enabled: legacyWriteEnabled('mobile-setup') };
  }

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

  /**
   * Ubah value1 satu key, hanya kunci yang bisa diubah di aplikasi lama (EDITABLE_SETTING_KEYS, bukan rahasia), dan set
   * lastupdate_timestamp. value2/value3 tidak diubah. Tidak menambah key baru.
   */
  async save(key: string, input: MobileSettingInput, username: string): Promise<MobileSetting> {
    if (isSecretSettingKey(key)) throw new ForbiddenException('Parameter rahasia tidak bisa diubah lewat Mizuho.');
    if (!isEditableSettingKey(key)) throw new ForbiddenException(`Parameter ${key} tidak bisa diubah (aplikasi lama juga tidak mengizinkan).`);
    const [before] = await this.db.query<{ value1: string | null; value2: string | null; value3: string | null }>(
      sql`SELECT value1, value2, value3 FROM dbo.mc_mst_mobile_setup WHERE keyname = ${key}`,
    );
    if (!before) throw new NotFoundException(`Parameter ${key} tidak ditemukan.`);
    const err = checkSettingValue(settingInfo(key).kind, input.value1);
    if (err) throw new BadRequestException(err);
    const v = { value1: input.value1.trim(), value2: before.value2 ?? '', value3: before.value3 ?? '' };
    await this.db.update('mobile-setup', sql`
      UPDATE dbo.mc_mst_mobile_setup SET value1 = ${v.value1},
        lastupdate_timestamp = GETDATE()
      WHERE keyname = ${key}`);
    const diff = (['value1', 'value2', 'value3'] as const).filter((k) => (before[k] ?? '') !== v[k])
      .map((k) => `${k}: "${before[k] ?? ''}" -> "${v[k]}"`);
    this.logger.log(`Parameter ${key} diubah oleh ${username}: ${diff.join('; ') || 'tidak ada perubahan'}`);
    const [after] = (await this.list()).filter((r) => r.key === key);
    return after!;
  }
}
