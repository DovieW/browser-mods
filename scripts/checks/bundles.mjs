export function checkBundles(metadata, scripts) {
  const errors = [];
  function filesFor(name, visited = new Set()) {
    if (visited.has(name)) return [];
    visited.add(name);
    const output = metadata.outputs[name];
    if (!output) return [];
    return [
      ...Object.keys(output.inputs),
      ...(output.imports ?? []).flatMap((file) => filesFor(file, visited)),
    ];
  }
  for (const name of Object.keys(metadata.outputs)) {
    if (!name.endsWith(".js")) continue;
    const inputs = filesFor(name);
    if (inputs.some((file) => /node_modules\/(react|react-dom)\//.test(file)))
      errors.push(`${name}: native React was bundled`);
    if (
      /\/(background|offscreen)\.js$/.test(name) &&
      inputs.some((file) => file.includes("@tanstack/redact"))
    )
      errors.push(`${name}: UI renderer in non-UI context`);
    if (inputs.some((file) => /^(tests|experiments)\//.test(file)))
      errors.push(`${name}: test or experiment code was bundled`);
    if (
      inputs.some((file) =>
        /^(src\/native-ai|node_modules\/openai)\//.test(file),
      )
    )
      errors.push(`${name}: native OpenAI companion code was bundled`);
    if (
      /\/(popup|launcher)\.js$/.test(name) &&
      inputs.some((file) =>
        /\/workspace\/ui\/(?:options|options-bootstrap|settings-panels|rule-preview|site-access)\.tsx?$/.test(
          file,
        ),
      )
    )
      errors.push(`${name}: Options views were bundled`);
    if (
      name.endsWith("/background.js") &&
      inputs.some(
        (file) => file.includes("/ui/") || file.includes("/offscreen/"),
      )
    )
      errors.push(`${name}: worker depends on a DOM/UI context`);
    if (
      /ModsTest|ModsUiFixture|globalThis\.runtime|importScripts\(/.test(
        scripts[name] ?? "",
      )
    )
      errors.push(`${name}: legacy or test runtime bridge was emitted`);
  }
  return errors;
}
