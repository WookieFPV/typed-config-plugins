import { describe, expect, it } from "bun:test";
import { publicPluginEntries } from "../publicPluginEntries";

describe("publicPluginEntries", () => {
    it("lists the known entries, best first", async () => {
        const exports = { ".": "./index.js", "./app.plugin.js": "./app.plugin.js", "./app.plugin": "./app.plugin.js", "./plugin": "./plugin.js", "./babel-plugin": "./babel.js" };
        expect(await publicPluginEntries("@s/a", async () => ({ exports }))).toEqual(["@s/a/plugin", "@s/a/app.plugin"]);
    });

    it("finds none without an exports map", async () => {
        expect(await publicPluginEntries("a", async () => ({}))).toEqual([]);
        expect(await publicPluginEntries("a", async () => ({ exports: "./index.js" }))).toEqual([]);
    });

    it("gives no answer when the registry fails", async () => {
        expect(await publicPluginEntries("a", () => Promise.reject(new Error("timeout")))).toBeUndefined();
    });
});
