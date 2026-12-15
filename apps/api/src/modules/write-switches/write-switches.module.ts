import { Module } from '@nestjs/common';
import { WriteSwitchesController } from './write-switches.controller.js';

@Module({ controllers: [WriteSwitchesController] })
export class WriteSwitchesModule {}
