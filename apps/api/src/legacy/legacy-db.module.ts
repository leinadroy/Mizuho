import { Global, Module } from '@nestjs/common';
import { LegacyDbService } from './legacy-db.service.js';
import { WriteSwitchService } from './write-switch.service.js';

@Global()
@Module({
  providers: [LegacyDbService, WriteSwitchService],
  exports: [LegacyDbService, WriteSwitchService],
})
export class LegacyDbModule {}
