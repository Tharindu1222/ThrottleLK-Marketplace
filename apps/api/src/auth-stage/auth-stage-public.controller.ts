import { Controller, Get } from '@nestjs/common';
import type { ApiSuccess } from '@throttlelk/types';
import { AuthStageImageService } from './auth-stage-image.service';

@Controller('auth')
export class AuthStagePublicController {
  constructor(private readonly authStage: AuthStageImageService) {}

  @Get('stage-image')
  async stageImage(): Promise<ApiSuccess<unknown>> {
    return {
      success: true,
      data: await this.authStage.getPublic(),
    };
  }
}
