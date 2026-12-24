import type { AppSettings, DesktopItem } from '../types';
import { ApiError, apiRequest } from './authApi';

export interface RemoteHomeConfig {
  found: boolean;
  desktopItems?: DesktopItem[];
  settings?: Partial<AppSettings>;
  schemaVersion?: number;
  clientUpdatedAt?: number;
  revision?: number;
  updatedAt?: string | null;
}

export interface HomeConfigPayload {
  desktopItems: DesktopItem[];
  settings: AppSettings;
  schemaVersion: number;
  clientUpdatedAt: number;
  revision: number;
}

export type HomeConfigSaveResult =
  | { status: 'saved'; config: RemoteHomeConfig }
  | { status: 'conflict'; remote: RemoteHomeConfig };

export function fetchHomeConfig(token: string): Promise<RemoteHomeConfig> {
  return apiRequest<RemoteHomeConfig>('/site-admin/public/home-config', {}, token);
}

export async function saveHomeConfig(
  token: string,
  payload: HomeConfigPayload
): Promise<HomeConfigSaveResult> {
  try {
    const config = await apiRequest<RemoteHomeConfig>(
      '/site-admin/public/home-config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
    return { status: 'saved', config };
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 409) {
      const remote = (cause.data as { remote?: RemoteHomeConfig } | null)?.remote;
      if (remote) return { status: 'conflict', remote };
    }
    throw cause;
  }
}

export function deleteHomeConfig(token: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/site-admin/public/home-config', { method: 'DELETE' }, token);
}
