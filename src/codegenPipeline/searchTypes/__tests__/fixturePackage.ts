import { afterAll } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Writes a made-up package to `node_modules` and removes it after the tests of that file.
 *
 * Real plugins are always on their latest version here, so a test that expects a certain file layout
 * from one of them breaks as soon as its author moves a file.
 */
export const fixturePackage = (name: string, files: Record<string, string>, packageJson: Record<string, unknown> = {}): string => {
    const npmPkg = `@typed-config-plugins-fixture/${name}`;
    const root = path.join("node_modules", npmPkg);
    for (const [file, content] of Object.entries({ "package.json": JSON.stringify({ name: npmPkg, version: "1.0.0", ...packageJson }), ...files })) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), content);
    }
    afterAll(() => rmSync(root, { recursive: true, force: true }));
    return npmPkg;
};

export const PLUGIN_TYPES = "type ConfigPlugin<T> = (config: any, props: T) => any;\ndeclare const plugin: ConfigPlugin<{ foo?: string }>;\nexport default plugin;\n";
