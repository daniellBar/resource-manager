const DEFAULT_DELAY_MS = 300;

export const wait = (ms = DEFAULT_DELAY_MS): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
