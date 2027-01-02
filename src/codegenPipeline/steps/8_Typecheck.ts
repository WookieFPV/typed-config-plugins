import { runTypecheck } from "../typecheck";
import { stepLogger } from "../utils/logger";

const { logger, step } = stepLogger("Typecheck");

export const typecheck = step(async () => {
    const { ok, output } = await runTypecheck();
    if (output) logger.warn(`tsc errors:\n${output}`);
    if (!ok) throw new Error("Typecheck failed - see tsc output above.");
});
