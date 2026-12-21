import type { Logger } from "pino";

export interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  backoffFactor: number;
}

export interface RetryDependencies {
  sleep: (ms: number) => Promise<void>;
  logger: Logger;
  isRetryable?: (error: unknown) => boolean;
}

export const runWithRetry = async <T>(
  operationName: string,
  operation: () => Promise<T>,
  config: RetryConfig,
  dependencies: RetryDependencies
): Promise<T> => {
  let delayMs = config.initialDelayMs;

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const retryable = dependencies.isRetryable?.(error) ?? true;
      if (!retryable || attempt >= config.maxAttempts) {
        throw error;
      }
      dependencies.logger.warn(
        { err: error, attempt, delayMs },
        `${operationName} failed, retrying`
      );
      await dependencies.sleep(delayMs);
      delayMs *= config.backoffFactor;
    }
  }
};
