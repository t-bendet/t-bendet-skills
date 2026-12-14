type Value = string | number | boolean;
type Options<T> = readonly [T, ...T[]];
type HarnessConfig = {
  issue: number;
  axes: Record<string, Options<{ key: string; name: string }>>;
  toggles: Record<string, Options<Value>>;
};

export const config = {
  issue: 0,
  axes: {
    layout: [
      { key: "A", name: "Stacked" },
      { key: "B", name: "Split" },
    ],
    detail: [
      { key: "A", name: "Compact" },
      { key: "B", name: "Expanded" },
    ],
  },
  toggles: {
    delay: [0, 800, 2000],
    cache: ["cold", "warm"],
  },
} as const satisfies HarnessConfig;

export const storageKey = `PROTOTYPE-${config.issue}`;
export const commentMarker = `PROTOTYPE (#${config.issue})`;

type Axes = typeof config.axes;
type Toggles = typeof config.toggles;
export type Choices = {
  -readonly [K in keyof Axes]: Axes[K][number]["key"];
} & {
  -readonly [K in keyof Toggles]: Toggles[K][number];
};
type ChoiceKey = keyof Choices;
type ChoiceValue = Choices[ChoiceKey];
type Option = { value: ChoiceValue; name: string };
type Group = { key: ChoiceKey; options: [Option, ...Option[]] };

function normalize({ axes, toggles }: HarnessConfig) {
  if (!Object.keys(axes).length)
    throw new Error("Define at least one prototype axis");
  const groups = [
    ...Object.entries(axes).map(([key, options]) => ({
      key,
      options: options.map(({ key: value, name }) => ({ value, name })),
    })),
    ...Object.entries(toggles).map(([key, values]) => ({
      key,
      options: values.map((value) => ({ value, name: String(value) })),
    })),
  ];
  const names = new Set(["timings"]);
  for (const { key, options } of groups) {
    if (names.has(key))
      throw new Error(`Duplicate or reserved prototype key: ${key}`);
    names.add(key);
    const values = options.map(({ value }) => String(value));
    if (!values.length || new Set(values).size !== values.length) {
      throw new Error(`Expected distinct, nonempty choices for ${key}`);
    }
  }
  return groups as [Group, ...Group[]];
}

export const groups = normalize(config);
export const switcherAttribute = "data-prototype-switcher";

export const defaults = Object.fromEntries(
  groups.map(({ key, options }) => [key, options[0].value]),
) as Choices;

export function readChoices(
  read: (key: ChoiceKey) => unknown,
  fallback: Choices = defaults,
): Choices {
  return Object.fromEntries(
    groups.map(({ key, options }) => {
      const raw = read(key);
      const match = !["string", "boolean", "number"].includes(typeof raw)
        ? undefined
        : options.find(({ value }) => String(value) === String(raw));
      return [key, match?.value ?? fallback[key]];
    }),
  ) as Choices;
}

export function initialChoices(params: URLSearchParams, saved: unknown) {
  const record: Record<string, unknown> =
    saved && typeof saved === "object" ? { ...saved } : {};
  const session = readChoices((key) => record[key]);
  return readChoices((key) => params.get(key), session);
}

export function writeChoices(params: URLSearchParams, choices: Choices) {
  for (const { key } of groups) {
    params.set(key, String(choices[key]));
  }
}
