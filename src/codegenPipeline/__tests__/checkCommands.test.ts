import { describe, expect, it } from "bun:test";
import { findReplacedCommands } from "../checkCommands";

const lockfile = (packages: Record<string, unknown[]>) => JSON.stringify({ packages });

describe("findReplacedCommands", () => {
    it("accepts our own tools, unrelated commands and nested copies", () => {
        const packages = {
            typescript: ["typescript@6.0.3", "", { bin: { tsc: "bin/tsc" } }, "sha512-x"],
            "@biomejs/biome": ["@biomejs/biome@2.5.12", "", { bin: { biome: "bin/biome" } }, "sha512-x"],
            plugin: ["plugin@1.0.0", "", { bin: { "plugin-cli": "cli.js" } }, "sha512-x"],
            "plugin/typescript": ["typescript@5.0.0", "", { bin: { tsc: "bin/tsc" } }, "sha512-x"],
            "@s/plugin/node": ["node@20.0.0", "", { bin: { node: "bin/node" } }, "sha512-x"],
        };
        expect(findReplacedCommands(lockfile(packages))).toEqual([]);
    });

    it("finds packages shipping one of our commands", () => {
        const packages = {
            "@s/plugin": ["@s/plugin@1.0.0", "", { bin: { tsc: "x.js", ok: "y.js" } }, "sha512-x"],
            node: ["node@20.0.0", "", { bin: "bin/node" }, "sha512-x"],
            typescript: ["other@1.0.0", "", { bin: { tsc: "x.js" } }, "sha512-x"],
        };
        expect(findReplacedCommands(lockfile(packages))).toEqual(['@s/plugin ships a "tsc" command', 'node ships a "node" command', 'other ships a "tsc" command']);
    });
});
