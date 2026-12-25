export {};

export interface DesktopCommandSetting {
  id: string;
  label: string;
  hotkey: string;
  defaultHotkey: string;
  error: string;
}

export interface DesktopSettingsView {
  commands: DesktopCommandSetting[];
  autoStart: boolean;
  autoStartSupported: boolean;
  reminder: { enabled: boolean; time: string };
  widget: { visible: boolean; pinned: boolean };
  dataDir: string;
}

export interface DesktopSettingsUpdate {
  hotkeys?: Record<string, string>;
  autoStart?: boolean;
  reminder?: { enabled?: boolean; time?: string };
  widget?: { visible?: boolean; pinned?: boolean };
}

export interface DesktopSettingsUpdateResult {
  ok: boolean;
  settings: DesktopSettingsView;
  errors: {
    commands?: Record<string, string>;
    autoStart?: string;
    reminder?: string;
  };
}

export interface SurfaceShownEvent {
  surface: string;
  clipboard?: string;
}

export interface LegacyDataInfo {
  available: boolean;
  path: string | null;
}

export interface DesktopDataInfo {
  dataDir: string;
  initialized: boolean;
  legacy: LegacyDataInfo;
  backupDir?: string | null;
}

export interface DesktopServiceStatus {
  ok: boolean;
  error: string;
}

export interface DesktopBridge {
  getApiBase(): string;
  getAuthToken(): string;
  openSurface(surfaceId: string): Promise<boolean>;
  hideSurface(): void;
  openWorkbench(route?: string): Promise<boolean>;
  onNavigate(callback: (route: string) => void): () => void;
  onSurfaceShown(callback: (event: SurfaceShownEvent) => void): () => void;
  onBadge(callback: (stats: { dueTotal: number; newAllowance: number }) => void): () => void;
  getSettings(): Promise<DesktopSettingsView>;
  updateSettings(patch: DesktopSettingsUpdate): Promise<DesktopSettingsUpdateResult>;
  setBadge(pluginId: string, stats: { dueTotal: number; newAllowance: number }): void;
  getServiceStatus(): Promise<DesktopServiceStatus>;
  restartService(): Promise<DesktopServiceStatus>;
  getDataInfo(): Promise<DesktopDataInfo>;
  chooseLegacyFolder(): Promise<string | null>;
  importData(options: { sourceDir?: string; replace?: boolean }): Promise<DesktopDataInfo>;
  completeSetup(pluginId: string): Promise<boolean>;
  openDataDir(): Promise<boolean>;
  __e2e?: {
    quit(): void;
    closeMain(): void;
    getState(): { mainVisible: boolean; surfaces: Record<string, boolean> };
  };
}

declare global {
  interface Window {
    desktop?: DesktopBridge;
  }
}
