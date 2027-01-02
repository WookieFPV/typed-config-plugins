import { isInstalled } from "../steps/5c_mark_unpublished";
import { downgradeLines, GENERATED_FILE, importedPackages } from "./generatedTypes";
import { loadLockedVersions, lockedVersionStatus } from "./lockedVersion";
import { report } from "./report";

// Run by CI before the checks. A package removed from npm breaks `tsc` on every branch until the
// weekly update has dealt with it. This drops the affected types from the checkout only, nothing is
// committed. It acts solely on packages npm confirms are gone, so real mistakes still fail CI.

const findMissing = (source: string) => [...importedPackages(source)].filter(([npmPkg]) => !isInstalled(npmPkg));

const source = await Bun.file(GENERATED_FILE).text();

if (findMissing(source).length) {
    // Optional dependencies that fail to download don't fail the install, so try those once more.
    await Bun.$`bun install --frozen-lockfile --ignore-scripts`.quiet().nothrow();
}

const missing = findMissing(source);
const locked = await loadLockedVersions();
const checked = await Promise.all(missing.map(async ([npmPkg, lines]) => ({ npmPkg, lines, ...(await lockedVersionStatus(npmPkg, locked.get(npmPkg))) })));
const gone = checked.filter(({ status }) => status === "versionRemoved" || status === "packageRemoved");

if (gone.length) {
    const healed = downgradeLines(
        source,
        gone.flatMap(({ lines }) => lines),
        "This package was removed from npm",
    );
    await Bun.write(GENERATED_FILE, healed.source);
}

for (const { npmPkg, status } of checked) {
    const healed = status === "versionRemoved" || status === "packageRemoved";
    const message = healed ? "was removed from npm, ignoring its types in this run" : `is not installed (npm status: ${status})`;
    console.log(`::warning::${npmPkg} ${message}`);
    await report(`\`${npmPkg}\` ${message}`);
}
if (!checked.length) console.log("All imported plugin packages are installed.");
