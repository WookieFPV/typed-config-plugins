import type { ConfigPlugin, ConfigPluginOptions } from "../../../../plugin/types";

export interface Plugins {
    typed: ConfigPluginOptions<ConfigPlugin<{ foo?: string }>>;
    withoutOptions: ConfigPluginOptions<ConfigPlugin>;
    unresolved: ConfigPluginOptions<typeof import("this-package-does-not-exist/plugin")["default"]>;
    untyped: ConfigPluginOptions<unknown>;
}
