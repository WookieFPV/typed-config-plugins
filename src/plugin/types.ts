// Ignore ExpoConfig to support more versions of expo-config
// biome-ignore lint/suspicious/noExplicitAny: We want to allow every expo config
type ExpoConfig = any;

export type ConfigPlugin<Props = void> = (config: ExpoConfig, props: Props) => ExpoConfig;

// Falls back to `any` (not `never`) for packages with no usable types - `never` makes the options
// argument uncallable with anything, which is worse than the permissive `any` an untyped JS import
// would have produced.
// biome-ignore lint/suspicious/noConfusingVoidType: ...
// biome-ignore lint/suspicious/noExplicitAny: intentional fallback for untyped packages
export type ConfigPluginOptions<T> = T extends ConfigPlugin<infer TOptions> ? Exclude<TOptions, void | undefined> : any;

// `any` or `unknown`. Wrapped in tuples on purpose: an import that can't be resolved is a special `any`,
// which turns every condition it is used in directly into `any` as well.
type IsUntyped<T> = [unknown] extends [T] ? true : false;

type DefaultExport<Module> = IsUntyped<Module> extends true ? Module : Module extends { default: infer Default } ? Default : Module;

// Since SDK 56, Expo packages also offer a typed helper for the app config, e.g. `expo-font/plugin`. It
// isn't a config plugin itself, but returns the entry for the `plugins` array: `["expo-font", options]`.
// biome-ignore lint/suspicious/noExplicitAny: matches the arguments of every helper
type HelperResult<T> = T extends (...args: any[]) => infer Result ? (IsUntyped<Result> extends true ? never : Extract<Result, readonly [string, unknown]>) : never;

// Some packages export a function that creates the plugin: `createPlugin(name, version)`.
// biome-ignore lint/suspicious/noExplicitAny: matches the arguments of every such function
type CreatedPlugin<T> = T extends (...args: any[]) => infer Result ? (IsUntyped<Result> extends true ? T : Result extends (...args: any[]) => unknown ? Result : T) : T;

type PluginOptions<T> = [HelperResult<T>] extends [never] ? ConfigPluginOptions<CreatedPlugin<T>> : Exclude<HelperResult<T>[1], undefined>;

/**
 * The options of the first plugin that has usable types. Packages move their plugin between versions,
 * and an import that doesn't exist in the installed version has no types, so it gets skipped.
 */
export type FirstPluginOptions<Plugins extends unknown[]> = Plugins extends [infer Plugin, ...infer Rest]
    ? IsUntyped<PluginOptions<DefaultExport<Plugin>>> extends true
        ? FirstPluginOptions<Rest>
        : PluginOptions<DefaultExport<Plugin>>
    : // biome-ignore lint/suspicious/noExplicitAny: same fallback as above
      any;
