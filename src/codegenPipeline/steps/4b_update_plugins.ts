import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";

const { logger, step } = stepLogger("Update Plugins");

// npm lets authors remove a release freely for 72 hours, and most malicious ones are caught by then.
const MINIMUM_RELEASE_AGE = 3 * 24 * 60 * 60;

const VERSION_FILES = ["packageList/package.json", "bun.lock"];

/** Remembers the current plugin versions. Call the result to go back to them. */
export const rememberVersions = async () => {
    const files = await Promise.all(VERSION_FILES.map(async (path) => ({ path, content: await Bun.file(path).text() })));
    return async () => {
        for (const { path, content } of files) await Bun.write(path, content);
    };
};

// The plugins are optional dependencies, so Bun only warns about one that can't be installed.
export const updatePlugins = step(async (restoreVersions: () => Promise<void>) => {
    const result = await Bun.$`bun --cwd=packageList update --ignore-scripts --minimum-release-age ${MINIMUM_RELEASE_AGE}`.quiet().nothrow();
    if (result.exitCode === 0) return;

    logger.warn(`- update failed (exit ${result.exitCode}), keeping the current versions: ${result.stderr.toString().trim()}`);
    await report("The plugins could not be updated, so they stay on their current versions until the next run");
    // `package.json` already says `latest` here, so installing without restoring it first would still
    // move plugins, and without the minimum release age.
    await restoreVersions();
    await Bun.$`bun install --frozen-lockfile --ignore-scripts`.quiet();
});
