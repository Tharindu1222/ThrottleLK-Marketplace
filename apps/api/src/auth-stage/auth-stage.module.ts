import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '../common/cache.module';
import { StorageModule } from '../storage/storage.module';
import { AuthStageImage } from './auth-stage-image.entity';
import { AuthStageImageService } from './auth-stage-image.service';
import { AuthStagePublicController } from './auth-stage-public.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([AuthStageImage]),
    StorageModule,
    CacheModule,
  ],
  controllers: [AuthStagePublicController],
  providers: [AuthStageImageService],
  exports: [AuthStageImageService],
})
export class AuthStageModule {}
