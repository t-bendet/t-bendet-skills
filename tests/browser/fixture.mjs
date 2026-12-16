import { build } from "esbuild";
import postcss from "postcss";
import v3 from "tailwindcss3";
import v4 from "@tailwindcss/postcss";

const template = "../../skills/prototype-harness/templates/switcher.tsx";
const { outputFiles } = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import { MemoryRouter } from "react-router";
      import { PrototypeSwitcher } from "${template}";
      createRoot(document.querySelector("main")).render(
        <MemoryRouter><PrototypeSwitcher /></MemoryRouter>
      );`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  define: { "import.meta.env.DEV": "true" },
  nodePaths: [process.cwd() + "/node_modules"],
  bundle: true,
  outdir: "dist",
  write: false,
});

const reset = "button { outline: none }";
const v4Input = `@import "tailwindcss" source(none); @source "${template}";`;
export const cases = {
  "v3 unlayered": [v3({ content: [template] }), "@tailwind base; @tailwind utilities;", reset],
  "v4 unlayered": [v4(), v4Input, reset],
  "v4 base": [v4(), v4Input, `@layer base { ${reset} }`],
};

// Give each host its own PostCSS source and reuse its CSS on both backgrounds.
const styles = new Map();
for (const [name, [plugin, input, rule]] of Object.entries(cases)) {
  const { css } = await postcss([plugin]).process(input + rule, { from: name + ".css" });
  styles.set(name, css);
}

export async function mount(page, name, background) {
  const css = styles.get(name);
  await page.route("http://fixture.test/", route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><style>${css}</style><body style="background:${background}">
      <button>Before</button><main></main><button>After</button>`,
  }));
  await page.goto("http://fixture.test/");
  await page.locator("button").first().focus();
  for (const file of outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  await page.locator("main button").first().waitFor();
}
