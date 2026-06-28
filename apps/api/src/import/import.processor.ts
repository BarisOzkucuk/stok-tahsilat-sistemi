import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Prisma } from '@prisma/client';
import { Job } from 'bullmq';
import ExcelJS from 'exceljs';
import { rm } from 'node:fs/promises';
import { PrismaService } from '../prisma/prisma.service';
import { IMPORT_QUEUE } from './import.constants';

interface ImportJobData {
  jobId: string;
  filePath: string;
}

type RowError = { row: number; error: string };

const str = (v: ExcelJS.CellValue): string | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'object') {
    // hücre formül/rich-text olabilir
    const obj = v as { text?: string; result?: unknown };
    if (typeof obj.text === 'string') return obj.text.trim();
    if (obj.result != null) return String(obj.result).trim();
  }
  return String(v).trim();
};

const num = (v: ExcelJS.CellValue): number => {
  const s = str(v);
  if (s == null) return 0;
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
};

@Processor(IMPORT_QUEUE)
export class ImportProcessor extends WorkerHost {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ImportJobData>): Promise<void> {
    const { jobId, filePath } = job.data;
    await this.prisma.importJob.update({ where: { id: jobId }, data: { status: 'PROCESSING' } });

    try {
      const rows = await this.parseFile(filePath);
      await this.prisma.importJob.update({
        where: { id: jobId },
        data: { totalRows: rows.length },
      });

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const errors: RowError[] = [];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const excelRow = i + 2; // 1. satır başlık
        try {
          const code = str(r['code']);
          const companyName = str(r['companyName']) ?? str(r['unvan']);
          const taxNumber = str(r['taxNumber']) ?? str(r['vergiNo']);
          if (!code || !companyName) {
            skipped++;
            errors.push({ row: excelRow, error: 'code ve companyName zorunlu' });
            continue;
          }

          const data = {
            code,
            companyName,
            taxOffice: str(r['taxOffice']),
            taxNumber,
            phone: str(r['phone']),
            address: str(r['address']),
            riskLimit: num(r['riskLimit']),
          };

          // UPSERT: önce vergi no, sonra cari kod ile mevcut kaydı ara (mükerrer kontrolü)
          const existing = await this.prisma.customer.findFirst({
            where: { OR: [...(taxNumber ? [{ taxNumber }] : []), { code }] },
          });

          if (existing) {
            await this.prisma.customer.update({ where: { id: existing.id }, data });
            updated++;
          } else {
            await this.prisma.customer.create({ data });
            inserted++;
          }
        } catch (e) {
          skipped++;
          errors.push({ row: excelRow, error: e instanceof Error ? e.message : 'Bilinmeyen hata' });
        }

        if (i % 10 === 0) {
          await this.prisma.importJob.update({
            where: { id: jobId },
            data: { processedRows: i + 1 },
          });
        }
      }

      await this.prisma.importJob.update({
        where: { id: jobId },
        data: {
          status: 'COMPLETED',
          processedRows: rows.length,
          insertedCount: inserted,
          updatedCount: updated,
          skippedCount: skipped,
          errorLog: errors as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (e) {
      await this.prisma.importJob.update({
        where: { id: jobId },
        data: {
          status: 'FAILED',
          errorLog: [
            { row: 0, error: e instanceof Error ? e.message : 'Dosya işlenemedi' },
          ] as unknown as Prisma.InputJsonValue,
        },
      });
    } finally {
      await rm(filePath).catch(() => undefined);
    }
  }

  private async parseFile(path: string): Promise<Record<string, ExcelJS.CellValue>[]> {
    const wb = new ExcelJS.Workbook();
    if (path.toLowerCase().endsWith('.csv')) {
      await wb.csv.readFile(path);
    } else {
      await wb.xlsx.readFile(path);
    }
    const ws = wb.worksheets[0];
    if (!ws) return [];

    const headers: string[] = [];
    ws.getRow(1).eachCell((cell, col) => {
      headers[col] = String(cell.value ?? '').trim();
    });

    const rows: Record<string, ExcelJS.CellValue>[] = [];
    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const obj: Record<string, ExcelJS.CellValue> = {};
      let empty = true;
      row.eachCell((cell, col) => {
        const key = headers[col];
        if (key) {
          obj[key] = cell.value;
          empty = false;
        }
      });
      if (!empty) rows.push(obj);
    }
    return rows;
  }
}
