import { readAppPermissionsStatus, requestNativeLocationPermission } from './reliabilityBridge';

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  timestamp?: number;
}

type LocationReply = Partial<DeviceLocation> & { requestId: string; error?: string };
type LocationHost = Window & {
  __CuyaraCoreSystemBridge?: { requestCurrentLocation?: (id: string) => void };
  __cuyaraOnLocationResult?: (reply: LocationReply) => void;
};

let pending: Promise<DeviceLocation> | undefined;

/** Call only in response to a user action that needs location. No background polling. */
export function getLocationForFeature(): Promise<DeviceLocation> {
  if (pending) return pending;
  const task = acquire();
  pending = task;
  void task.finally(() => { if (pending === task) pending = undefined; }).catch(() => {});
  return task;
}

async function acquire(): Promise<DeviceLocation> {
  if (typeof window === 'undefined') throw new Error('unavailable');
  const host = window as LocationHost;
  const native = host.__CuyaraCoreSystemBridge;
  if (!native?.requestCurrentLocation) throw new Error('unavailable');
  if (!readAppPermissionsStatus().location.granted) {
    if (readAppPermissionsStatus().location.state === 'PERMANENTLY_DENIED') throw new Error('permission_blocked');
    await new Promise<void>((resolve, reject) => {
      const deadline = Date.now() + 60000;
      const timer = setInterval(() => {
        const status = readAppPermissionsStatus().location;
        if (status.granted) { clearInterval(timer); resolve(); }
        else if (status.state === 'PERMANENTLY_DENIED' || status.state === 'DENIED' || Date.now() >= deadline) {
          clearInterval(timer); reject(new Error('permission_denied'));
        }
      }, 500);
      try { requestNativeLocationPermission(); }
      catch { clearInterval(timer); reject(new Error('unavailable')); }
    });
  }
  return new Promise((resolve, reject) => {
    const id = 'feature-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    const previous = host.__cuyaraOnLocationResult;
    const cleanup = () => { clearTimeout(timer); if (host.__cuyaraOnLocationResult === handler) host.__cuyaraOnLocationResult = previous; };
    const handler = (reply: LocationReply) => {
      if (reply.requestId !== id) { previous?.(reply); return; }
      cleanup();
      if (typeof reply.latitude === 'number' && Number.isFinite(reply.latitude) && Math.abs(reply.latitude) <= 90 &&
          typeof reply.longitude === 'number' && Number.isFinite(reply.longitude) && Math.abs(reply.longitude) <= 180) {
        resolve({ latitude: reply.latitude, longitude: reply.longitude, accuracyMeters: reply.accuracyMeters, timestamp: reply.timestamp });
      } else reject(new Error(reply.error || 'unavailable'));
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, 25000);
    host.__cuyaraOnLocationResult = handler;
    try { native.requestCurrentLocation!(id); }
    catch { cleanup(); reject(new Error('unavailable')); }
  });
}
