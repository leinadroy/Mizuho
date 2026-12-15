import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { WRITE_SWITCH_FEATURES, WRITE_SWITCH_INFO, type WriteSwitchFeature, type WriteSwitchRow } from '@mizuho/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { registerSwitchLoader, setOpenSwitches } from './legacy-db.service.js';

/**
 * Saklar buka/kunci approve LKH/CC/SKT, disimpan di tabel AppWriteSwitch (database Mizuho, bukan database lama).
 * Tanpa baris = terkunci. Dibaca saat API mulai, setelah tiap perubahan, dan ulang tepat sebelum setiap tulis.
 */
@Injectable()
export class WriteSwitchService implements OnModuleInit {
  private readonly logger = new Logger('SaklarApprove');

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    registerSwitchLoader(() => this.openSet());
    try {
      setOpenSwitches(await this.openSet());
    } catch (e) {
      // Database Mizuho tidak terbaca: semua tetap terkunci.
      this.logger.warn(`Saklar approve tidak bisa dibaca, semua dianggap terkunci: ${(e as Error).message}`);
    }
  }

  private async openSet() {
    const rows = await this.prisma.writeSwitch.findMany({ where: { isOpen: true }, select: { feature: true } });
    return new Set(rows.map((r) => r.feature).filter((f) => (WRITE_SWITCH_FEATURES as readonly string[]).includes(f)));
  }

  async list(): Promise<WriteSwitchRow[]> {
    const rows = await this.prisma.writeSwitch.findMany();
    setOpenSwitches(rows.filter((r) => r.isOpen).map((r) => r.feature));
    return WRITE_SWITCH_FEATURES.map((feature) => {
      const r = rows.find((x) => x.feature === feature);
      return {
        feature, ...WRITE_SWITCH_INFO[feature], isOpen: !!r?.isOpen,
        updatedBy: r?.updatedBy ?? null, updatedAt: r?.updatedAt?.toISOString() ?? null,
      };
    });
  }

  async set(feature: WriteSwitchFeature, isOpen: boolean, username: string) {
    const data = { isOpen, updatedBy: username.slice(0, 50), updatedAt: new Date() };
    await this.prisma.writeSwitch.upsert({ where: { feature }, create: { feature, ...data }, update: data });
    setOpenSwitches(await this.openSet());
    this.logger.log(`${WRITE_SWITCH_INFO[feature].label} ${isOpen ? 'DIBUKA' : 'dikunci'} oleh ${username}`);
    return this.list();
  }
}
