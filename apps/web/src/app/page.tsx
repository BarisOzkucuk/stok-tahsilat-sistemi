'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { landingPath, useAuth } from '@/lib/auth';
import { Spinner } from '@/components/ui';

export default function Home() {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    router.replace(user ? landingPath(user.role) : '/login');
  }, [ready, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label="Yönlendiriliyor…" />
    </div>
  );
}
