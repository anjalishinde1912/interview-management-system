import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { CandidatesController } from './candidates.controller';
import { CandidatesService } from './candidates.service';

/** Feature 02: see docs/features/02-candidates.md */
@Module({
  imports: [
    // Uploads stay in memory so the real file type can be checked before anything is stored.
    // UPLOAD_MAX_BYTES is the hard ceiling; per-kind limits are checked in the service.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        storage: memoryStorage(),
        limits: { fileSize: config.getOrThrow<number>('UPLOAD_MAX_BYTES'), files: 1, fields: 5 },
      }),
    }),
  ],
  controllers: [CandidatesController],
  providers: [CandidatesService],
  exports: [CandidatesService],
})
export class CandidatesModule {}
