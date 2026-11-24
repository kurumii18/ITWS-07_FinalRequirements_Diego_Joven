import { registerPlugin } from '@capacitor/core';

export interface CampusFixHttpPlugin {
  request(options: { url: string; method?: string; headers?: Record<string, string>; body?: string; connectTimeout?: number; readTimeout?: number }): Promise<{ status: number; body: string }>;
  getImage(options: { url: string; connectTimeout?: number; readTimeout?: number }): Promise<{ status: number; base64?: string; mimeType?: string }>;
}

export const CampusFixHttp = registerPlugin<CampusFixHttpPlugin>('CampusFixHttp');
