import { json } from "npm-registry-fetch";
import { npmQueue } from "./npmQueue";

type Fetcher = (uri: string) => Promise<unknown>;

// The conventional public entries for a config plugin, best first. The last two are the same file, so
// only one of them is needed.
const ENTRIES = [["./plugin"], ["./expo"], ["./app.plugin", "./app.plugin.js"]];

/**
 * The config plugin entries (e.g. `expo-font/plugin`) the newest version of a package makes public.
 *
 * Returns `undefined` if the registry gave no answer, so that callers can keep what they know.
 */
export const publicPluginEntries = async (npmPkg: string, fetcher: Fetcher = (uri) => json(uri)): Promise<string[] | undefined> =>
    npmQueue.add(async () => {
        try {
            const { exports } = (await fetcher(`/${npmPkg.replace("/", "%2f")}/latest`)) as { exports?: unknown };
            if (typeof exports !== "object" || exports === null) return [];
            return ENTRIES.flatMap((names) => names.find((name) => name in exports) ?? []).map((entry) => npmPkg + entry.slice(1));
        } catch {
            return undefined;
        }
    });
