import { mapAsync } from "es-toolkit/array";
import { publicPluginEntries } from "../npmRegistry/publicPluginEntries";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";
import type { RnDepPersist } from "../utils/types";

const { logger, step } = stepLogger("Find Public Plugin Entries");

// We resolve types against the version we have installed, but users often have a newer one. Newer
// versions tend to add an `exports` map that blocks the internal file we import, which silently turns
// the options into `any`. So also record the public entries of the newest version as a fallback.
export const findPublicEntries = step(async () => {
    const packages = (await packageListFile.load("withPluginAndTypes")).filter(({ types, unpublished }) => types?.path && types.valid && !unpublished);

    const byKey = new Map<string, string[] | undefined>();
    await mapAsync(packages, async (dep) => byKey.set(dep.githubUrl, await publicPluginEntries(dep.npmPkg)), { concurrency: 20 });

    const withEntries = (dep: RnDepPersist): RnDepPersist => {
        const entries = byKey.get(dep.githubUrl);
        if (!dep.types || !entries) return dep;
        const publicEntries = entries.filter((entry) => entry !== dep.types?.path);
        return { ...dep, types: { ...dep.types, publicEntries: publicEntries.length ? publicEntries : undefined } };
    };
    await packageListFile.save((await packageListFile.load()).map(withEntries));
    logger.log(`Packages with public entries: ${[...byKey.values()].filter((entries) => entries?.length).length}/${packages.length}`);
});
