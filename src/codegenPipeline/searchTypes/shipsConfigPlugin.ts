import fs from "node:fs";
import path from "node:path";
import { Glob } from "bun";

/**
 * Whether the installed version of a package has a config plugin. Not every one has an `app.plugin.js`,
 * so without that file, any code that uses Expo's `config-plugins` counts as well.
 */
export const shipsConfigPlugin = (npmPkg: string): boolean => {
    const root = path.join("node_modules", npmPkg);
    if (["js", "cjs", "mjs", "ts"].some((extension) => fs.existsSync(path.join(root, `app.plugin.${extension}`)))) return true;
    for (const file of new Glob("**/*.{js,cjs,mjs,ts}").scanSync({ cwd: root })) {
        if (file.split(path.sep).includes("node_modules")) continue;
        if (fs.readFileSync(path.join(root, file), "utf8").includes("config-plugins")) return true;
    }
    return false;
};
