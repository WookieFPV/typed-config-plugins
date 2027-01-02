import { describe, expect, it } from "bun:test";
import { plugin } from "../plugin";

// Our own sample plugins instead of real ones: those change their options whenever they want, which
// would break these tests without anything being wrong here.
declare module "../plugin" {
    interface ThirdPartyPlugins {
        "sample-optional": { enabled?: boolean };
        "sample-required": { id: string; enabled?: boolean };
    }
}

describe("plugin", () => {
    it("returns the name, and the options if there are any", () => {
        expect(plugin("sample-optional")).toEqual(["sample-optional"]);
        expect(plugin("sample-optional", { enabled: true })).toEqual(["sample-optional", { enabled: true }]);
    });

    it("checks the options", () => {
        plugin("sample-optional", {});
        plugin("sample-required", { id: "" });

        // @ts-expect-error unknown option
        plugin("sample-optional", { foo: true });

        // @ts-expect-error wrong type
        plugin("sample-optional", { enabled: "yes" });

        // @ts-expect-error missing option
        plugin("sample-required", {});
    });

    it("knows the generated plugins and their aliases", () => {
        expect(plugin("expo-build-properties")).toEqual(["expo-build-properties"]);
        expect(plugin("@sentry/react-native/expo")).toEqual(["@sentry/react-native/expo"]);

        // @ts-expect-error unknown plugin
        plugin("sample-unknown");
    });
});
