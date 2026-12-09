import { useSyncExternalStore } from 'react';
import { telemetryService, type TelemetryStatus } from '../services/telemetryService';

/** The current AI progress status (Script Doctor indicator). Any number of readers. */
export function useTelemetry(): TelemetryStatus | null {
  return useSyncExternalStore(telemetryService.subscribe, telemetryService.getStatus, telemetryService.getStatus);
}
