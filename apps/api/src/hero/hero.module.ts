import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '../common/cache.module';
import { StorageModule } from '../storage/storage.module';
import { HeroSlide } from './hero-slide.entity';
import { HeroSlidesService } from './hero-slides.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([HeroSlide]),
    StorageModule,
    CacheModule,
  ],
  providers: [HeroSlidesService],
  exports: [HeroSlidesService],
})
export class HeroModule {}
