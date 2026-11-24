import { registerPlugin } from '@capacitor/core';

export interface AppUpdatePlugin {
  download(options: { url: string; filename?: string }): Promise<{ downloadId: string }>;
}

export const AppUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate');
