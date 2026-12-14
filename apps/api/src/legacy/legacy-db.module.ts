import { Global, Module } from '@nestjs/common';
import { LegacyDbService } from './legacy-db.service.js';

@Global()
@Module({
  providers: [LegacyDbService],
  exports: [LegacyDbService],
})
export class LegacyDbModule {}
