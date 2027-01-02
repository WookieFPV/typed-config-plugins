// Every package can ship commands, and they all end up in `node_modules/.bin`, which `bun run` puts
// first in `PATH`. A plugin shipping a `node` or `tsc` command would have its code executed by our
// scripts, even though plugins are only meant to be read. Uses no dependencies, so that CI can run it
// before installing anything.

/** Commands our scripts rely on, with the package allowed to provide them (`null`: none is). */
const PROTECTED_COMMANDS: Record<string, string | null> = {
    tsc: "typescript",
    tsup: "tsup",
    biome: "@biomejs/biome",
    changeset: "@changesets/cli",
    lefthook: "lefthook",
    ...Object.fromEntries(["node", "bun", "bunx", "npm", "npx", "git", "gh", "sh", "bash", "env"].map((name) => [name, null])),
};

type LockEntry = [resolved: string, ...rest: unknown[]];

const isInfo = (value: unknown): value is { bin?: string | Record<string, string> } => typeof value === "object" && value !== null && !Array.isArray(value);

const commandsOf = (name: string, entry: LockEntry): string[] => {
    const bin = entry.find(isInfo)?.bin;
    if (!bin) return [];
    return typeof bin === "string" ? [name.slice(name.lastIndexOf("/") + 1)] : Object.keys(bin);
};

// Keys look like `pkg`, `@scope/pkg`, or `parent/pkg` for a nested copy. Nested commands stay in the
// `.bin` of their parent, so they can't get in the way.
const isNested = (key: string) => key.split("/").length > (key.startsWith("@") ? 2 : 1);

export const findReplacedCommands = (lockfile: string): string[] => {
    const { packages } = Bun.JSONC.parse(lockfile) as { packages: Record<string, LockEntry> };
    return Object.entries(packages).flatMap(([key, entry]) => {
        if (isNested(key)) return [];
        // The resolved name, as an alias (`"typescript": "npm:other@1.0.0"`) keeps the key's name.
        const name = entry[0].slice(0, entry[0].indexOf("@", 1));
        return commandsOf(name, entry)
            .filter((command) => Object.hasOwn(PROTECTED_COMMANDS, command) && PROTECTED_COMMANDS[command] !== name)
            .map((command) => `${name} ships a "${command}" command`);
    });
};

if (import.meta.main) {
    const replaced = findReplacedCommands(await Bun.file("bun.lock").text());
    for (const problem of replaced) console.error(`::error::${problem}, which our scripts would run instead of the real one. Don't install this.`);
    if (replaced.length) process.exit(1);
    console.log("No plugin replaces a command.");
}
