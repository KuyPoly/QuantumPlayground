// Smoke test: every shared component renders without throwing (server render, no DOM needed).

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CircuitView from "./CircuitView";
import Intro from "./Intro";
import Lamp from "./Lamp";
import Menu from "./Menu";
import Stepper from "./Stepper";

const noop = () => {};

describe("shared UI", () => {
  it("CircuitView renders tokens and the empty state", () => {
    expect(renderToString(createElement(CircuitView, { tokens: [{ label: "Oracle" }, { label: "Measure", on: true }], note: "1 oracle call" }))).toMatch(/class="[^"]*tok on[^"]*">Measure/);
    expect(renderToString(createElement(CircuitView, { tokens: [], empty: "empty circuit" }))).toContain("empty circuit");
  });

  it("Stepper marks done, now and next", () => {
    const html = renderToString(createElement(Stepper, { steps: ["Mark", "Boost", "Measure"], current: 1 }));
    expect(html.match(/<svg/g)).toHaveLength(1); // one ✓ for the done step
    expect(html).toContain('aria-current="step"');
  });

  it("Intro has Start match and Learn buttons", () => {
    const html = renderToString(
      createElement(Intro, {
        title: "Treasure Hunt",
        sub: "Find the chest.",
        steps: [{ key: "1", name: "Oracle", gate: "Z on the target", does: "Flips the sign.", learn: "Phase is invisible." }],
        goal: "Find the treasure.",
        rule: "Each step is one turn.",
        onStart: noop,
        onLearn: noop,
      }),
    );
    expect(html).toContain("Start match");
    expect(html).toContain("Learn");
  });

  it("Menu and Lamp render", () => {
    expect(renderToString(createElement(Menu, { game: "grover", title: "Treasure Hunt", subtitle: "Grover", onBack: noop, onHelp: noop }))).toContain("Treasure Hunt");
    expect(renderToString(createElement(Lamp, { state: "ok", label: "Correct" }))).toContain('aria-label="Correct"');
  });
});
