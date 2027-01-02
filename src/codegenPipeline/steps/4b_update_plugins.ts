import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";

const { logger, step } = stepLogger("Update Plugins");

// npm lets authors remove a release freely for 72 hours, and most malicious ones are caught by then.
const MINIMUM_RELEASE_AGE = 3 * 24 * 60 * 60;

// The plugins are optional dependencies, so Bun only warns about one that can't be installed.
export const updatePlugins = step(async () => {
    const result = await Bun.$`bun --cwd=packageList update --ignore-scripts --minimum-release-age ${MINIMUM_RELEASE_AGE}`.quiet().nothrow();
    if (result.exitCode === 0) return;

    logger.warn(`- update failed (exit ${result.exitCode}), keeping the current versions: ${result.stderr.toString().trim()}`);
    await report("The plugins could not be updated, so they stay on their current versions until the next run");
    await Bun.$`bun install --ignore-scripts`.quiet();
});
