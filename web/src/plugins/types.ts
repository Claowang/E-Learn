import type { ComponentType, ReactNode } from 'react';
import type { AppConfig } from '../types';

export type Notify = (text: string, kind?: 'ok' | 'error' | 'info') => void;

export interface WorkbenchContext {
  config: AppConfig | null;
  notify: Notify;
  refreshKey: number;
  online: boolean;
  onSaved: () => void;
  onQueueChanged: () => void;
  onConfigChange: (config: AppConfig) => void;
  onLogout: () => void;
  initialWordId?: string;
}

export interface SurfaceContext {
  config: AppConfig | null;
  notify: Notify;
  onDataChanged: () => void;
}

export interface SetupContext {
  notify: Notify;
  recovery: boolean;
  onDone: () => void;
}

export interface WorkbenchTab {
  key: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export interface LearningPluginUI {
  id: 'learning';
  tabs: WorkbenchTab[];
  renderWorkbench(tab: string, ctx: WorkbenchContext): ReactNode;
  renderSurface(surface: string, ctx: SurfaceContext): ReactNode;
  renderSetup(ctx: SetupContext): ReactNode;
  getBadgeStats(): Promise<{ dueTotal: number; newAllowance: number }>;
}
