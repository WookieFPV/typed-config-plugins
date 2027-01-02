import { existsSync } from "node:fs";
import path from "node:path";
import { mapAsync } from "es-toolkit/array";
import { type NpmPackageStatus, npmPackageStatus } from "../npmRegistry/npmPackageStatus";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";
import type { RnDepPersist } from "../utils/types";

const { logger, step } = stepLogger("Mark Unpublished Packages");

export const isInstalled = (npmPkg: string) => existsSync(path.join("node_modules", npmPkg, "package.json"));

// A package that was removed from npm can't be installed anymore, so importing its types breaks
// `tsc` for the whole generated file. Codegen emits `unknown` for packages flagged here.
//
// Not being installed isn't enough to flag one: that also happens when a single install fails.
// Only the registry saying the package is gone counts, and an unclear answer changes nothing.
// `types` stays untouched, so a package that gets published again is typed again.
export const markUnpublished = async (
    dep: RnDepPersist,
    { installed = isInstalled, status = npmPackageStatus }: { installed?: (npmPkg: string) => boolean; status?: (npmPkg: string) => Promise<NpmPackageStatus> } = {},
): Promise<RnDepPersist> => {
    const result = installed(dep.npmPkg) ? "published" : await status(dep.npmPkg);
    if (result === "unknown") return dep;

    const unpublished = result === "unpublished" || undefined;
    if (unpublished === dep.unpublished) return dep;
    return { ...dep, unpublished };
};

export const markUnpublishedPackages = step(async () => {
    const packages = await packageListFile.load("withPluginAndTypes");
    const checked = await mapAsync(packages, (dep) => markUnpublished(dep), { concurrency: 20 });

    const changed = checked.filter((dep, i) => dep !== packages[i]);
    for (const dep of changed) logger.warn(`- ${dep.npmPkg} ${dep.unpublished ? "was removed from npm, dropping its types" : "is back on npm"}`);
    if (!changed.length) return;

    // Full load+save because `packageListFile.update()` ignores explicit `undefined`s, so it could
    // never clear the flag (see the same workaround in `5b_revalidate_plugin_types.ts`).
    const byKey = new Map(changed.map((dep) => [dep.githubUrl, dep]));
    const allPackages = await packageListFile.load();
    await packageListFile.save(allPackages.map((dep) => byKey.get(dep.githubUrl) ?? dep));
});
