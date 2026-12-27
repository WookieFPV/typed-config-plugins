import { json } from "npm-registry-fetch";
import { npmQueue } from "./npmQueue";

export type NpmPackageStatus = "published" | "unpublished" | "unknown";

type Fetcher = (packageName: string) => Promise<unknown>;

/**
 * Tells a package that was removed from npm apart from a registry hiccup.
 *
 * `npmPackageExists` answers `false` for both, which is fine for skipping a new package until the
 * next run, but not for changing one we already ship types for. Only a 404 counts as `unpublished`.
 */
export const npmPackageStatus = async (packageName: string, fetcher: Fetcher = (name) => json(name, { fullMetadata: false })): Promise<NpmPackageStatus> =>
    npmQueue.add(async () => {
        try {
            await fetcher(packageName);
            return "published";
        } catch (error) {
            return (error as { code?: string } | null)?.code === "E404" ? "unpublished" : "unknown";
        }
    });
