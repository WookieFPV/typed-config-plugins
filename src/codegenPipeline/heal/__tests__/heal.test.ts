import { describe, expect, it } from "bun:test";
import { downgradeLines, importedPackages, parseTscErrors } from "../generatedTypes";
import { lockedVersionStatus, parseLockedVersions } from "../lockedVersion";

const source = [
    "export interface Plugins {",
    '    "a": ConfigPluginOptions<typeof import("a/build/index")["default"]>;',
    "    // @ts-expect-error [Invalid types or not exported]",
    '    "@scope/b": ConfigPluginOptions<typeof import("@scope/b/plugin")["default"]>;',
    '    "@scope/b/expo": ConfigPluginOptions<typeof import("@scope/b/plugin")["default"]>;',
    "}",
].join("\n");

describe("parseTscErrors", () => {
    it("reads file and line, and ignores other output", () => {
        const raw = "src/plugin/pluginTypes.ts(859,71): error TS2307: Cannot find module 'x' or its corresponding type declarations.";
        expect(parseTscErrors(`${raw}\n  some detail\n`)).toEqual([{ file: "src/plugin/pluginTypes.ts", line: 859, raw }]);
    });
});

describe("downgradeLines", () => {
    it("replaces only the broken plugins", () => {
        const result = downgradeLines(source, [2, 5], "gone");
        expect(result.plugins).toEqual(["a", "@scope/b/expo"]);
        expect(result.source.split("\n")).toEqual([
            "export interface Plugins {",
            "    // gone:",
            '    "a": ConfigPluginOptions<unknown>;',
            "    // @ts-expect-error [Invalid types or not exported]",
            '    "@scope/b": ConfigPluginOptions<typeof import("@scope/b/plugin")["default"]>;',
            "    // gone:",
            '    "@scope/b/expo": ConfigPluginOptions<unknown>;',
            "}",
        ]);
    });

    it("drops the suppression, whether the error is on it or on the plugin", () => {
        const fromComment = downgradeLines(source, [3], "gone");
        expect(fromComment).toEqual(downgradeLines(source, [4], "gone"));
        expect(fromComment.plugins).toEqual(["@scope/b"]);
        expect(fromComment.source).not.toContain("@ts-expect-error");
    });

    it("leaves lines alone that aren't a plugin", () => {
        expect(downgradeLines(source, [1, 99], "gone")).toEqual({ source, plugins: [] });
    });
});

describe("importedPackages", () => {
    it("maps packages to every line importing them", () => {
        expect([...importedPackages(source)]).toEqual([
            ["a", [2]],
            ["@scope/b", [4, 5]],
        ]);
    });
});

describe("lockedVersionStatus", () => {
    const packument = { versions: { "1.1.1": {} }, "dist-tags": { latest: "1.1.1" } };
    const fail = (code: string) => () => Promise.reject(Object.assign(new Error(code), { code }));

    it("tells a removed version, a removed package and a registry problem apart", async () => {
        expect(await lockedVersionStatus("a", "1.1.1", async () => packument)).toEqual({ status: "available" });
        expect(await lockedVersionStatus("a", "1.1.0", async () => packument)).toEqual({ status: "versionRemoved", latest: "1.1.1" });
        expect(await lockedVersionStatus("a", "1.1.0", fail("E404"))).toEqual({ status: "packageRemoved" });
        expect(await lockedVersionStatus("a", "1.1.0", fail("E503"))).toEqual({ status: "unknown" });
        expect(await lockedVersionStatus("a", "1.1.0", async () => ({}))).toEqual({ status: "unknown" });
        expect(await lockedVersionStatus("a", undefined, async () => packument)).toEqual({ status: "unknown" });
    });

    it("reads locked versions from bun.lock", () => {
        const locked = parseLockedVersions('{ "packages": { "@s/a": ["@s/a@1.2.0", "", {}, "sha512-x"], "b": ["b@2.0.0", "", {}, "sha512-y"], } }');
        expect([...locked]).toEqual([
            ["@s/a", "1.2.0"],
            ["b", "2.0.0"],
        ]);
    });
});
