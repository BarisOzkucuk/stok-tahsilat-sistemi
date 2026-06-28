'use client';

import { useEffect, useRef, useState } from 'react';
import { API_BASE, apiFetch, getAccessToken } from '@/lib/api';
import { Button, Modal } from '@/components/ui';

interface ImportJob {
  id: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  totalRows: number;
  processedRows: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  errorLog?: { row: number; error: string }[] | null;
}

export function ImportModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (pollRef.current) clearInterval(pollRef.current);
    },
    [],
  );

  const upload = async () => {
    if (!file) return;
    setError(null);
    setUploading(true);
    setJob(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/import/customers`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd,
      });
      if (!res.ok) {
        const b = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(b?.message ?? 'Yükleme başarısız');
      }
      const { jobId } = (await res.json()) as { jobId: string };
      pollRef.current = setInterval(() => {
        void (async () => {
          const j = await apiFetch<ImportJob>(`/import/${jobId}`);
          setJob(j);
          if (j.status === 'COMPLETED' || j.status === 'FAILED') {
            if (pollRef.current) clearInterval(pollRef.current);
            setUploading(false);
            if (j.status === 'COMPLETED') onDone();
          }
        })();
      }, 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hata');
      setUploading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Excel'den Cari Yükle">
      <div className="space-y-4">
        <p className="text-sm text-slate-500">
          Sütunlar: <code className="rounded bg-slate-100 px-1">code, companyName, taxOffice,
          taxNumber, phone, address, riskLimit</code>. Vergi no / cari kod ile eşleşen kayıtlar
          güncellenir (UPSERT), kalanlar eklenir.
        </p>
        <input
          type="file"
          accept=".xlsx,.csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-semibold file:text-brand-700"
        />
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {job && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <div>
              Durum: <b>{job.status}</b> ({job.processedRows}/{job.totalRows})
            </div>
            {job.status === 'COMPLETED' && (
              <div className="mt-1 text-green-700">
                {job.insertedCount} eklendi · {job.updatedCount} güncellendi · {job.skippedCount}{' '}
                atlandı
              </div>
            )}
            {job.errorLog && job.errorLog.length > 0 && (
              <div className="mt-1 text-red-600">{job.errorLog.length} hatalı satır atlandı</div>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Kapat
          </Button>
          <Button type="button" onClick={() => void upload()} disabled={!file || uploading}>
            {uploading ? 'İşleniyor…' : 'Yükle'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
