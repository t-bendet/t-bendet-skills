const viewports = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
};

export function planShots({ topic, groups, cases, filter }) {
  const matrix = groups.reduce(
    (rows, { key, options }) =>
      rows.flatMap((row) =>
        options.map(({ value }) => ({ ...row, [key]: value })),
      ),
    [{}],
  );
  const slug = (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
  const selected = new Map();
  for (const params of matrix) {
    const variant = Object.entries(params)
      .map(([key, value]) => `${slug(key)}-${slug(value)}`)
      .join("-");
    for (const scenario of cases) {
      for (const [device, viewport] of Object.entries(viewports)) {
        const name = `${topic}-${variant}-${slug(scenario.name)}-${device}`;
        if (!name.includes(filter)) continue;
        if (selected.has(name))
          throw new Error(`Duplicate screenshot name: ${name}`);
        selected.set(name, { name, params, scenario, viewport });
      }
    }
  }
  if (!selected.size) throw new Error(`No captures match: ${filter}`);
  return selected.values();
}
