import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { groups, switcherAttribute, type Choices } from "./config";
import { proto, setProto, syncUrl, useChoices } from "./store";
import "./switcher.css";

const marker = { [switcherAttribute]: "" };
const pill = (active = false) =>
  `prototype-control rounded-full px-2 py-1 hover:bg-fuchsia-800 ` +
  (active ? "bg-fuchsia-500 text-fuchsia-950" : "");
const [firstAxis, ...otherGroups] = groups;
const ownsArrowKeys =
  "input, textarea, select, [role=tree], [role=listbox], [role=grid], [role=tablist]";

type Group = (typeof groups)[number];

function selectedOption({ key, options }: Group, state: Choices) {
  return options.find(({ value }) => value === state[key]) ?? options[0];
}

function cycle(delta: number) {
  const { key, options } = firstAxis;
  const index = options.indexOf(selectedOption(firstAxis, proto()));
  const next = options[(index + delta + options.length) % options.length];
  if (next) setProto({ [key]: next.value });
}

export function PrototypeSwitcher() {
  return import.meta.env.DEV ? <Switcher /> : null;
}

function Switcher() {
  const state = useChoices();
  const { key } = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const restoreFocus = useRef(false);

  function toggle() {
    restoreFocus.current = true;
    setCollapsed(!collapsed);
  }

  function focusAfterToggle(button: HTMLButtonElement | null) {
    if (button && restoreFocus.current) {
      restoreFocus.current = false;
      button.focus();
    }
  }

  useEffect(syncUrl, [key]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.closest(ownsArrowKeys) || target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        cycle(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (collapsed) {
    return (
      <button
        {...marker}
        type="button"
        aria-label="Expand the prototype bar"
        aria-expanded={false}
        ref={focusAfterToggle}
        onClick={toggle}
        className="prototype-control fixed right-3 bottom-3 z-[100] rounded-full border-2 border-fuchsia-500 bg-fuchsia-950/95 px-3 py-1.5 font-mono text-xs text-fuchsia-50 shadow-2xl"
      >
        proto {state[firstAxis.key]}
      </button>
    );
  }

  const selected = selectedOption(firstAxis, state);

  return (
    <div
      {...marker}
      className="pointer-events-none fixed inset-x-0 bottom-3 z-[100] flex justify-center px-3"
    >
      <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1 rounded-2xl border-2 border-fuchsia-500 bg-fuchsia-950/95 px-3 py-1.5 font-mono text-xs text-fuchsia-50 shadow-2xl backdrop-blur">
        <div className="flex flex-wrap items-center justify-center gap-x-2">
          <span className="opacity-60">{firstAxis.key}</span>
          <button
            type="button"
            aria-label={`Previous ${firstAxis.key} variant`}
            onClick={() => cycle(-1)}
            className={pill()}
          >
            ←
          </button>
          <span className="font-bold tracking-wide">
            {state[firstAxis.key]} ({selected.name})
          </span>
          <button
            type="button"
            aria-label={`Next ${firstAxis.key} variant`}
            onClick={() => cycle(1)}
            className={pill()}
          >
            →
          </button>
          <button
            type="button"
            aria-label="Collapse the prototype bar"
            aria-expanded={true}
            ref={focusAfterToggle}
            onClick={toggle}
            className={pill()}
          >
            ▾
          </button>
        </div>
        {otherGroups.map((group) => (
          <ChoiceRow key={group.key} group={group} state={state} />
        ))}
        {/* extras: mount a child component here for session-specific controls.
            Read useProto().timings inside the child for a navigation readout. */}
      </div>
    </div>
  );
}

function ChoiceRow({ group, state }: { group: Group; state: Choices }) {
  const { key, options } = group;
  const current = selectedOption(group, state);
  return (
    <div
      role="group"
      aria-label={key}
      className="flex flex-wrap items-center justify-center gap-1"
    >
      <span className="opacity-60">{key}</span>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          title={option.name}
          aria-pressed={current === option}
          onClick={() => setProto({ [key]: option.value })}
          className={pill(current === option)}
        >
          {String(option.value)}
        </button>
      ))}
      {current.name !== String(current.value) && (
        <span className="opacity-80">{current.name}</span>
      )}
    </div>
  );
}
