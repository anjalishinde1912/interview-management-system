import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FILE_STORAGE } from './file-storage';
import { LocalFileStorage } from './local-file-storage';

/**
 * Provides the FileStorage adapter. Only the local adapter exists for now;
 * add an S3 / Azure Blob adapter here, chosen by env, once hosting is decided.
 */
@Global()
@Module({
  providers: [
    {
      provide: FILE_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new LocalFileStorage(config.getOrThrow<string>('UPLOAD_DIR')),
    },
  ],
  exports: [FILE_STORAGE],
})
export class StorageModule {}
