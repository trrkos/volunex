import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { FilesService } from './files.service';
import { PresignedUrlDto } from './dto/presigned-url.dto';
import { ConfirmAttachmentDto } from './dto/confirm-attachment.dto';

@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('presigned-url')
  @UseGuards(JwtAuthGuard)
  getPresignedUrl(@CurrentUser() user: JwtPayloadUser, @Body() dto: PresignedUrlDto) {
    return this.files.getPresignedUploadUrl(dto, user.id);
  }

  @Post('confirm')
  @UseGuards(JwtAuthGuard)
  confirm(@CurrentUser() user: JwtPayloadUser, @Body() dto: ConfirmAttachmentDto) {
    return this.files.confirmAttachment(dto, user.id);
  }
}
