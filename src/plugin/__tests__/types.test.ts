import { describe, it } from "bun:test";
import type { ConfigPlugin, FirstPluginOptions } from "../types";

// Checked by `tsc`, there is nothing to run. Every case has to reject wrong options, as a type that
// accidentally ends up as `any` would pass all other checks.

// @ts-expect-error a module that really doesn't exist, TypeScript treats that differently from `any`
type Unresolved = typeof import("this-package-does-not-exist/plugin");
type Options = { a: string };
type Module = { default: ConfigPlugin<Options> };
type Helper = { default: (props?: Options) => [string, Options] };

const accept = <T>(..._options: T[]) => {};

describe("FirstPluginOptions", () => {
    it("uses the first plugin with types", () => {
        accept<FirstPluginOptions<[ConfigPlugin<Options>, { default: ConfigPlugin<{ b: number }> }]>>({ a: "" });
        // @ts-expect-error wrong option
        accept<FirstPluginOptions<[ConfigPlugin<Options>, { default: ConfigPlugin<{ b: number }> }]>>({ b: 1 });
    });

    it("skips imports that don't exist", () => {
        accept<FirstPluginOptions<[Unresolved["default"], Unresolved, Module]>>({ a: "" });
        // @ts-expect-error wrong type
        accept<FirstPluginOptions<[Unresolved["default"], Unresolved, Module]>>({ a: 1 });
    });

    it("skips modules that aren't a plugin", () => {
        // @ts-expect-error wrong type
        accept<FirstPluginOptions<[{ other: string }, Module]>>({ a: 1 });
    });

    it("understands Expo's typed helpers", () => {
        accept<FirstPluginOptions<[Unresolved["default"], Helper]>>({ a: "" });
        // @ts-expect-error wrong type
        accept<FirstPluginOptions<[Unresolved["default"], Helper]>>({ a: 1 });
    });

    it("understands functions that create the plugin", () => {
        accept<FirstPluginOptions<[{ default: (name: string) => ConfigPlugin<Options> }]>>({ a: "" });
        // @ts-expect-error wrong type
        accept<FirstPluginOptions<[{ default: (name: string) => ConfigPlugin<Options> }]>>({ a: 1 });
    });

    it("accepts anything if nothing has types", () => {
        accept<FirstPluginOptions<[Unresolved["default"], Unresolved]>>({ a: 1 }, "b");
    });
});
