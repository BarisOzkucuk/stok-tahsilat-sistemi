import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@stok/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ImportService } from './import.service';

@Controller('import')
export class ImportController {
  constructor(private readonly importService: ImportService) {}

  @Post('customers')
  @Roles(Role.ADMIN)
  @UseInterceptors(FileInterceptor('file'))
  uploadCustomers(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('sub') userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Dosya gerekli (alan adı: file)');
    }
    return this.importService.enqueueCustomerImport(file, userId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FINANCE)
  async getJob(@Param('id') id: string) {
    const job = await this.importService.getJob(id);
    if (!job) {
      throw new NotFoundException('İçe aktarım işi bulunamadı');
    }
    return job;
  }
}
