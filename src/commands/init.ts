import {InitCommandCancelledError, runInitCommand} from './init-flow.js';

export async function executeInitCommand(options: {force: boolean}): Promise<number> {
  try {
    await runInitCommand({
      cwd: process.cwd(),
      force: options.force
    });

    return 0;
  } catch (error) {
    if (error instanceof InitCommandCancelledError) {
      return 130;
    }

    throw error;
  }
}
