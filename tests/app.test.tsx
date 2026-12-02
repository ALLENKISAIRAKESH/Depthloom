// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../src/app/App";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe("Depthloom Kinetic Studio UI integration", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it("renders fullscreen canvas, empty state actions, settings drawer, presets, and reset", async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    expect(container.querySelector("canvas#canvas")).toBeTruthy();
    expect(container.textContent).toContain("Live Depth-Aware ASCII Studio");
    expect(container.textContent).toContain("+ Add Image");
    expect(container.textContent).toContain("Live Webcam");
    expect(container.textContent).toContain("Prism Sphere");

    // Open collapsible settings drawer
    const settingsBtn = container.querySelector("#settingsToggle") as HTMLButtonElement | null;
    expect(settingsBtn).toBeTruthy();
    await act(async () => {
      settingsBtn?.click();
    });
    expect(container.querySelector("#panel")?.classList.contains("open")).toBe(true);

    // Apply Amber Matrix preset and check fontSize output becomes 10px
    const amberBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Amber Matrix"),
    );
    await act(async () => {
      amberBtn?.click();
    });
    expect(container.querySelector("#sizeSlider")?.getAttribute("value")).toBe("10");

    // Reset restores 8px
    const resetBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.trim() === "Reset",
    );
    await act(async () => {
      resetBtn?.click();
    });
    expect(container.querySelector("#sizeSlider")?.getAttribute("value")).toBe("8");

    await act(async () => {
      root.unmount();
    });
  });
});
