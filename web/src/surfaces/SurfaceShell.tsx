import { useEffect, type ReactNode } from 'react';
import { IconClose } from '../components';

export function SurfaceShell({
  title,
  children,
  footer
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      window.desktop?.hideSurface();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="surface-shell">
      <div className="surface-titlebar">
        <div className="surface-title">{title}</div>
        <button
          type="button"
          className="surface-close"
          aria-label="关闭浮窗"
          title="关闭（Esc）"
          onClick={() => window.desktop?.hideSurface()}
        >
          <IconClose />
        </button>
      </div>
      <div className="surface-body">{children}</div>
      {footer && <div className="surface-footer">{footer}</div>}
    </div>
  );
}
