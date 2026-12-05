// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// packages/core has its own dev copy of React (the web's version). The app
// must bundle exactly one React and one React Native, so both always resolve
// from this app, whoever imports them.
const SINGLETONS = new Set(["react", "react-native"]);
const appEntry = path.join(__dirname, "index.ts");
const upstream = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const root = moduleName.startsWith("@") ? moduleName.split("/").slice(0, 2).join("/") : moduleName.split("/")[0];
  const ctx = SINGLETONS.has(root) ? { ...context, originModulePath: appEntry } : context;
  return (upstream ?? context.resolveRequest)(ctx, moduleName, platform);
};

module.exports = config;
