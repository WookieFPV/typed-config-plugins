import { describe, expect, it } from "bun:test";
import { resolveAppPluginExportPath } from "../resolveAppPluginExportPath";
import { fixturePackage } from "./fixturePackage";

const both = fixturePackage("both-entries", {}, { exports: { "./app.plugin": "./app.plugin.js", "./app.plugin.js": "./app.plugin.js" } });
const onlyJs = fixturePackage("only-js-entry", {}, { exports: { "./app.plugin.js": "./app.plugin.js" } });
const noExports = fixturePackage("no-exports", {});

describe("resolveAppPluginExportPath", () => {
    it("prefers the extension-less `app.plugin` key when the package exposes one", () => {
        expect(resolveAppPluginExportPath(both)).toBe(`${both}/app.plugin`);
    });

    it("falls back to the `.js` key when that's the only one declared", () => {
        expect(resolveAppPluginExportPath(onlyJs)).toBe(`${onlyJs}/app.plugin.js`);
    });

    it("returns undefined for a package without an `exports` map", () => {
        expect(resolveAppPluginExportPath(noExports)).toBeUndefined();
    });
});
