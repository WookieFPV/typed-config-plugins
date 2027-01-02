import { file } from "bun";
import { difference, filterAsync, uniq } from "es-toolkit/array";
import { npmPackageExists } from "../npmRegistry/npmPackageExists";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";

const { logger, step } = stepLogger("Save Config Plugin Package List");

const PACKAGE_JSON = "packageList/package.json";

// Every plugin is listed as `latest`, and `bun.lock` holds the actual version. So there is never a
// pinned version that could be outdated or removed from npm: each update just follows `latest`, up or down.
export const updatePackagesPackageJsonFile = step(async () => {
    const packages = await packageListFile.load("withPlugin");
    const packageJson = await file(PACKAGE_JSON).json();
    const listed = Object.keys(packageJson.optionalDependencies ?? {});

    const unlisted = difference(uniq(packages.map((pkg) => pkg.npmPkg)), listed);
    const added = await filterAsync(unlisted, npmPackageExists, { concurrency: 20 });
    if (added.length) logger.log(`Adding ${added.length} new deps: ${added.join(", ")}`);

    packageJson.optionalDependencies = Object.fromEntries([...listed, ...added].sort().map((npmPkg) => [npmPkg, "latest"]));
    await file(PACKAGE_JSON).write(`${JSON.stringify(packageJson, null, 2)}\n`);
});
