export const eventStreamConfig = {
  heartbeatIntervalMs: 30_000,
  retryDelayMs: 3_000,
  maxBufferedBytes: 1_048_576,
} as const;
