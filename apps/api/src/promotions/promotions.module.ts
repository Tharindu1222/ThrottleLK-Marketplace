import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAuditModule } from '../admin/admin-audit.module';
import { Listing } from '../listings/listing.entity';
import { ListingsModule } from '../listings/listings.module';
import { HeroModule } from '../hero/hero.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PartListing } from '../part-listings/part-listing.entity';
import { PartListingsModule } from '../part-listings/part-listings.module';
import { AdminPromotionsController } from './admin-promotions.controller';
import { HomeController } from './home.controller';
import { HomepagePlacement } from './homepage-placement.entity';
import { PayHereModule } from './payhere.module';
import { ListingPackagesModule } from '../listing-packages/listing-packages.module';
import { PromoBankAccount } from './promo-bank-account.entity';
import { PromoPackage } from './promo-package.entity';
import { PromoRequest } from './promo-request.entity';
import { PromoSettings } from './promo-settings.entity';
import { PromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PromoPackage,
      PromoBankAccount,
      PromoSettings,
      PromoRequest,
      HomepagePlacement,
      Listing,
      PartListing,
    ]),
    ListingsModule,
    PartListingsModule,
    NotificationsModule,
    HeroModule,
    AdminAuditModule,
    PayHereModule,
    ListingPackagesModule,
  ],
  controllers: [
    PromotionsController,
    AdminPromotionsController,
    HomeController,
  ],
  providers: [PromotionsService],
  exports: [PromotionsService],
})
export class PromotionsModule {}
