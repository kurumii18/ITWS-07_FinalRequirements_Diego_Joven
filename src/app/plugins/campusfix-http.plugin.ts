import { registerPlugin } from '@capacitor/core';

export interface CampusFixHttpPlugin {
  request(options: { url: string; method?: string; headers?: Record<string, string>; body?: string; connectTimeout?: number; readTimeout?: number }): Promise<{ status: number; body: string }>;
}

export const CampusFixHttp = registerPlugin<CampusFixHttpPlugin>('CampusFixHttp');
