import { describe, expect, it } from "bun:test";
import { fixturePackage } from "../../searchTypes/__tests__/fixturePackage";
import { shipsConfigPlugin } from "../../searchTypes/shipsConfigPlugin";
import type { RnDepPersist } from "../../utils/types";
import { markRemoved } from "../5e_mark_removed_plugins";

const dep: RnDepPersist = { githubUrl: "https://github.com/example/example", npmPkg: "example", hasConfigPlugin: true };

describe("markRemoved", () => {
    it("flags a package without a plugin, and clears the flag once it's back", () => {
        expect(markRemoved(dep, () => false)).toEqual({ ...dep, pluginRemoved: true });
        expect(markRemoved({ ...dep, pluginRemoved: true }, () => true).pluginRemoved).toBeUndefined();
        expect(markRemoved(dep, () => true)).toBe(dep);
    });
});

describe("shipsConfigPlugin", () => {
    it("finds plugins with and without an app.plugin.js", () => {
        expect(shipsConfigPlugin(fixturePackage("ships-entry", { "app.plugin.js": "" }))).toBe(true);
        expect(shipsConfigPlugin(fixturePackage("ships-main", { "build/index.js": 'require("@expo/config-plugins")' }))).toBe(true);
        expect(shipsConfigPlugin(fixturePackage("ships-none", { "index.js": "", "node_modules/a/index.js": 'require("expo/config-plugins")' }))).toBe(false);
    });
});
