import { describe, expect, it } from "bun:test";
import { computePackageExportFlag } from "../computePackageExportFlag";
import { findBestConfigPluginTypePath } from "../findConfigPluginTypePath";
import { findBestConfigPluginTypePathCombined } from "../findPluginTypePathCombined";
import { findModuleImplementation } from "../resolveDefaultExportPath";
import { fixturePackage, PLUGIN_TYPES } from "./fixturePackage";

const reExport = (target: string) => `module.exports = require("${target}");\n`;
const IMPLEMENTATION = "exports.default = (config) => config;\n";

// No `exports` map, `app.plugin.js` leads to a file with types next to it.
const plain = fixturePackage("plain", {
    "app.plugin.js": reExport("./plugin/build"),
    "plugin/build/index.js": IMPLEMENTATION,
    "plugin/build/index.d.ts": PLUGIN_TYPES,
    "plugin/build/types.d.ts": PLUGIN_TYPES,
});

// The types are in a different folder than the implementation.
const separateTypes = fixturePackage("separate-types", {
    "app.plugin.js": reExport("./dist/commonjs/expo"),
    "dist/commonjs/expo.js": IMPLEMENTATION,
    "dist/typescript/expo.d.ts": PLUGIN_TYPES,
});

const untyped = fixturePackage("untyped", { "app.plugin.js": reExport("./plugins/withPlugin.js"), "plugins/withPlugin.js": IMPLEMENTATION });

const typedEntry = fixturePackage(
    "typed-entry",
    { "app.plugin.js": reExport("./plugin/build"), "plugin/build/index.js": IMPLEMENTATION, "plugin/build/index.d.ts": PLUGIN_TYPES },
    { exports: { "./app.plugin": { types: "./plugin/build/index.d.ts", default: "./app.plugin.js" }, "./app.plugin.js": "./app.plugin.js" } },
);

// `exports` blocks the file with the types, and nothing that can be imported leads to it.
const blocked = fixturePackage(
    "blocked",
    { "app.plugin.js": reExport("./plugin/build"), "plugin/build/index.js": IMPLEMENTATION, "plugin/build/index.d.ts": PLUGIN_TYPES },
    { exports: { "./app.plugin.js": "./app.plugin.js" } },
);

// Like `expo-build-properties` since SDK 58.
const exportedAsRoot = fixturePackage(
    "exported-as-root",
    { "app.plugin.js": reExport("./build/withPlugin"), "build/withPlugin.js": IMPLEMENTATION, "build/withPlugin.d.ts": PLUGIN_TYPES },
    { exports: { ".": { source: "./src/withPlugin.ts", default: "./build/withPlugin.js" }, "./app.plugin.js": "./app.plugin.js" } },
);

describe("findModuleImplementation", () => {
    it("follows app.plugin.js to the implementation", async () => {
        expect(await findModuleImplementation(plain)).toBe(`${plain}/plugin/build/index`);
        expect(await findModuleImplementation(separateTypes)).toBe(`${separateTypes}/dist/commonjs/expo`);
    });
});

describe("findBestConfigPluginTypePath", () => {
    it("breaks ties between equally short paths alphabetically", async () => {
        expect(await findBestConfigPluginTypePath(plain)).toBe(`${plain}/plugin/build/index.d.ts`);
    });
});

describe("findBestConfigPluginTypePathCombined", () => {
    it("uses the types next to the implementation", async () => {
        expect(await findBestConfigPluginTypePathCombined(plain)).toBe(`${plain}/plugin/build/index`);
    });

    it("finds types in a different folder than the implementation", async () => {
        expect(await findBestConfigPluginTypePathCombined(separateTypes)).toBe(`${separateTypes}/dist/typescript/expo`);
    });

    it("returns the implementation when there are no types", async () => {
        expect(await findBestConfigPluginTypePathCombined(untyped)).toBe(`${untyped}/plugins/withPlugin`);
    });

    it("prefers the exports-declared app.plugin entry when it actually type-checks", async () => {
        expect(await findBestConfigPluginTypePathCombined(typedEntry)).toBe(`${typedEntry}/app.plugin`);
    });

    it("falls back to the internal path when the exports-declared app.plugin entry has no types", async () => {
        expect(await findBestConfigPluginTypePathCombined(blocked)).toBe(`${blocked}/plugin/build/index`);
    });

    it("uses another declared export that leads to the same file", async () => {
        expect(await findBestConfigPluginTypePathCombined(exportedAsRoot)).toBe(exportedAsRoot);
    });
});

describe("computePackageExportFlag", () => {
    it("is undefined for paths the package declares itself", () => {
        expect(computePackageExportFlag(blocked, `${blocked}/app.plugin.js`)).toBeUndefined();
        expect(computePackageExportFlag(exportedAsRoot, exportedAsRoot)).toBeUndefined();
    });

    it("is true when the path reaches into package internals", () => {
        expect(computePackageExportFlag(blocked, `${blocked}/plugin/build/index`)).toBe(true);
    });

    it("is undefined for a package without an `exports` map, regardless of path", () => {
        expect(computePackageExportFlag(plain, `${plain}/plugin/build/index`)).toBeUndefined();
    });
});
