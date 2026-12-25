import { useEffect, useState } from 'react';
import { SurfaceShell } from '../../surfaces/SurfaceShell';
import type { AppConfig } from '../../types';
import { Review } from '../../views/Review';

export function ReviewSurface({
  config,
  notify,
  onDataChanged
}: {
  config: AppConfig | null;
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  onDataChanged: () => void;
}) {
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    const subscribe = window.desktop?.onSurfaceShown;
    if (!subscribe) return;
    return subscribe((event) => {
      if (event.surface !== 'review') return;
      setRefreshSignal((value) => value + 1);
    });
  }, []);

  return (
    <SurfaceShell title="复习">
      <Review
        config={config}
        notify={notify}
        online
        compact
        refreshSignal={refreshSignal}
        onProgress={onDataChanged}
      />
    </SurfaceShell>
  );
}
