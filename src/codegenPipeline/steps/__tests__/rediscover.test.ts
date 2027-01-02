import { describe, expect, it } from "bun:test";
import type { RnDepPersist } from "../../utils/types";
import { rediscover } from "../5_find_plugin_types";

type Types = NonNullable<RnDepPersist["types"]>;

const dep = (types: Types): RnDepPersist => ({ githubUrl: "https://github.com/example/example", npmPkg: "example", hasConfigPlugin: true, types });
const finds = (types: Partial<Types>) => async (searched: RnDepPersist) => dep({ ...(searched.types as Types), ...types });
const findsNew = finds({ path: "example/new", valid: true, packageExport: undefined });

describe("rediscover", () => {
    it("switches to the new path when the recorded one broke, and remembers the old one", async () => {
        expect((await rediscover(dep({ path: "example/old", valid: false }), findsNew)).types).toMatchObject({ path: "example/new", previousPath: "example/old" });
    });

    it("switches when `exports` blocks the recorded path", async () => {
        expect((await rediscover(dep({ path: "example/old", valid: true, packageExport: true }), findsNew)).types?.path).toBe("example/new");
    });

    it("replaces a broken path even if the new one is blocked, and keeps the one that worked last", async () => {
        const broken = dep({ path: "example/old", valid: false, previousPath: "example/worked" });
        expect((await rediscover(broken, finds({ path: "example/new", valid: true, packageExport: true }))).types).toMatchObject({ path: "example/new", previousPath: "example/worked" });
    });

    it("drops a pinned path that broke, but keeps the rest of the override", async () => {
        const result = await rediscover(dep({ path: "example/old", valid: false, override: { path: "example/pinned", name: "withExample", alias: ["example/expo"] } }), findsNew);
        expect(result.types?.override).toEqual({ name: "withExample", alias: ["example/expo"] });
    });

    it("changes nothing when the search finds nothing better", async () => {
        const broken = dep({ path: "example/old", valid: false });
        expect(await rediscover(broken, finds({ valid: false }))).toBe(broken);
        const blocked = dep({ path: "example/old", valid: true, packageExport: true });
        expect(await rediscover(blocked, finds({ path: "example/other", valid: true, packageExport: true }))).toBe(blocked);
    });

    it("leaves working entries and manual decisions alone", async () => {
        for (const types of [
            { path: "example/old", valid: true },
            { path: "example/old", valid: false, override: { ignore: true } },
            { path: "example/old", valid: false, override: { valid: false } },
        ]) {
            const entry = dep(types);
            expect(await rediscover(entry, findsNew)).toBe(entry);
        }
    });
});
