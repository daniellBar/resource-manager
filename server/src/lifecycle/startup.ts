import type { Server } from "node:http";

export interface StartupSteps {
  recoverInterruptedScans: () => Promise<number>;
  listen: () => Promise<Server>;
  startScanRunner: () => void;
}

export const startServer = async (steps: StartupSteps): Promise<Server> => {
  await steps.recoverInterruptedScans();
  const server = await steps.listen();
  steps.startScanRunner();
  return server;
};
