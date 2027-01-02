import { loadLockedVersions, lockedVersionStatus } from "../heal/lockedVersion";
import { report } from "../heal/report";
import { stepLogger } from "../utils/logger";
import { isInstalled } from "./5c_mark_unpublished";

const { logger, step } = stepLogger("Repair Missing Packages");

const loadMissing = async () => {
    const { optionalDependencies = {} } = await Bun.file("packageList/package.json").json();
    return Object.keys(optionalDependencies).filter((npmPkg) => !isInstalled(npmPkg));
};

// Bun only warns when an optional dependency can't be installed, so look for the gaps afterwards:
// a failed download is tried again, and a version that was removed from npm is replaced by the
// latest one. Packages that are gone entirely are left to `5c_mark_unpublished.ts`.
export const repairInstalls = step(async () => {
    const locked = await loadLockedVersions();
    const missing = await Promise.all((await loadMissing()).map(async (npmPkg) => ({ npmPkg, ...(await lockedVersionStatus(npmPkg, locked.get(npmPkg))) })));

    if (missing.some(({ status }) => status === "available")) await Bun.$`bun i --ignore-scripts`.quiet().nothrow();

    for (const dep of missing) {
        if (dep.status !== "versionRemoved") continue;
        const { npmPkg, latest } = dep;
        const change = `${locked.get(npmPkg)} was removed from npm, moving to ${latest}`;
        const result = await Bun.$`bun --cwd=packageList i --optional --ignore-scripts ${`${npmPkg}@${latest}`}`.quiet().nothrow();
        if (result.exitCode === 0 && isInstalled(npmPkg)) {
            logger.log(`- ${npmPkg} ${change}`);
            await report(`\`${npmPkg}\`: ${change}`);
        } else {
            logger.warn(`- ${npmPkg} ${change} failed (exit ${result.exitCode}): ${result.stderr.toString().trim()}`);
        }
    }
});
