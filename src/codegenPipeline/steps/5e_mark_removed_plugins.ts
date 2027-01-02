import { shipsConfigPlugin } from "../searchTypes/shipsConfigPlugin";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";
import type { RnDepPersist } from "../utils/types";
import { isInstalled } from "./5c_mark_unpublished";

const { step } = stepLogger("Mark Removed Plugins");

export const markRemoved = (dep: RnDepPersist, ships = shipsConfigPlugin): RnDepPersist => {
    const pluginRemoved = !ships(dep.npmPkg) || undefined;
    return pluginRemoved === dep.pluginRemoved ? dep : { ...dep, pluginRemoved };
};

// Packages are only searched for a config plugin once, but some drop it later. Their name stays
// available for users of older versions, it just doesn't count as a plugin without types.
export const markRemovedPlugins = step(async () => {
    const packages = await packageListFile.load();
    const isCandidate = (dep: RnDepPersist) => !!dep.npmPkg && !dep.ignore && !!dep.hasConfigPlugin && isInstalled(dep.npmPkg);
    const checked = packages.map((dep) => (isCandidate(dep) ? markRemoved(dep) : dep));
    const changed = checked.filter((dep, i) => dep !== packages[i]);
    if (!changed.length) return;
    await packageListFile.save(checked);

    const removed = [...new Set(changed.filter((dep) => dep.pluginRemoved).map((dep) => dep.npmPkg))];
    if (removed.length) await report(`The latest version has no config plugin: ${removed.map((name) => `\`${name}\``).join(", ")}`);
});
