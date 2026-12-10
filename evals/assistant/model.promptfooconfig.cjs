const { modelCases } = require("./cases.cjs");

module.exports = {
  description:
    "Browser Mods assistant model tool choices (synthetic inputs only)",
  prompts: ["{{request}}"],
  providers: ["file://./model-provider.cjs"],
  tests: modelCases,
};
