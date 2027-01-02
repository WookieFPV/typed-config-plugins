import { json } from "npm-registry-fetch";
import { npmQueue } from "../npmRegistry/npmQueue";

type Packument = { versions?: Record<string, unknown>; "dist-tags"?: { latest?: string } };
type Fetcher = (packageName: string) => Promise<unknown>;

/**
 * - `available`: the locked version can be installed, so a missing package is just a failed install
 * - `versionRemoved`: only this version is gone, `latest` can replace it
 * - `packageRemoved`: nothing left to install
 * - `unknown`: the registry gave no clear answer, so nothing should be changed
 */
export type LockedVersionStatus = { status: "available" | "packageRemoved" | "unknown" } | { status: "versionRemoved"; latest: string };

export const lockedVersionStatus = async (npmPkg: string, version: string | undefined, fetcher: Fetcher = (name) => json(name, { fullMetadata: false })): Promise<LockedVersionStatus> =>
    npmQueue.add(async () => {
        try {
            const packument = (await fetcher(npmPkg)) as Packument;
            const latest = packument["dist-tags"]?.latest;
            if (!version || !packument.versions || !latest) return { status: "unknown" };
            return version in packument.versions ? { status: "available" } : { status: "versionRemoved", latest };
        } catch (error) {
            return { status: (error as { code?: string } | null)?.code === "E404" ? "packageRemoved" : "unknown" };
        }
    });

/** Reads the version each package is locked to. Entries look like `"pkg": ["pkg@1.2.3", ...]`. */
export const parseLockedVersions = (lockfile: string): Map<string, string> => {
    const { packages = {} } = Bun.JSONC.parse(lockfile) as { packages?: Record<string, [string, ...unknown[]]> };
    return new Map(Object.entries(packages).map(([name, [resolved]]) => [name, resolved.slice(resolved.lastIndexOf("@") + 1)]));
};

export const loadLockedVersions = async () => parseLockedVersions(await Bun.file("bun.lock").text());
