import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DealersModule } from '../dealers/dealers.module';
import { Dealer } from '../dealers/dealer.entity';
import { Listing } from '../listings/listing.entity';
import { ListingPostOrder } from '../listing-packages/listing-post-order.entity';
import { ListingsModule } from '../listings/listings.module';
import { PartListing } from '../part-listings/part-listing.entity';
import { PartListingsModule } from '../part-listings/part-listings.module';
import { PartsDealer } from '../parts-dealers/parts-dealer.entity';
import { PartsDealersModule } from '../parts-dealers/parts-dealers.module';
import { PromoRequest } from '../promotions/promo-request.entity';
import { Report } from '../reports/report.entity';
import { ReportsModule } from '../reports/reports.module';
import { AuthStageModule } from '../auth-stage/auth-stage.module';
import { HeroModule } from '../hero/hero.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { UsersModule } from '../users/users.module';
import { AdminAuditModule } from './admin-audit.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    ListingsModule,
    DealersModule,
    PartsDealersModule,
    PartListingsModule,
    ReportsModule,
    TaxonomyModule,
    HeroModule,
    AuthStageModule,
    UsersModule,
    AdminAuditModule,
    TypeOrmModule.forFeature([
      Listing,
      Dealer,
      PartsDealer,
      PartListing,
      Report,
      PromoRequest,
      ListingPostOrder,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
