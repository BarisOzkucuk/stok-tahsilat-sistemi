import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { IMPORT_QUEUE } from './import.constants';

@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(IMPORT_QUEUE) private readonly queue: Queue,
  ) {}

  async enqueueCustomerImport(file: Express.Multer.File, userId?: string) {
    const job = await this.prisma.importJob.create({
      data: { type: 'customers', status: 'PENDING', createdById: userId ?? null },
    });

    const dir = join(process.cwd(), 'uploads');
    await mkdir(dir, { recursive: true });
    const ext = extname(file.originalname) || '.xlsx';
    const filePath = join(dir, `${job.id}${ext}`);
    await writeFile(filePath, file.buffer);

    await this.queue.add('customers', { jobId: job.id, filePath });
    return { jobId: job.id };
  }

  getJob(id: string) {
    return this.prisma.importJob.findUnique({ where: { id } });
  }
}
