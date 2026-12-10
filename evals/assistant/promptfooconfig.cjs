const { contractCases } = require("./cases.cjs");

module.exports = {
  description: "Browser Mods assistant contracts (offline)",
  prompts: ["Browser Mods contract case {{check}}"],
  providers: ["file://./contract-provider.cjs"],
  tests: contractCases,
};
