import { registerPlugin } from '@capacitor/core';

export interface CampusFixDiscoveryPlugin {
  discover(options?: { timeout?: number }): Promise<{ ok: boolean; service: string; serverUrl: string }>;
}

export const CampusFixDiscovery = registerPlugin<CampusFixDiscoveryPlugin>('CampusFixDiscovery');
