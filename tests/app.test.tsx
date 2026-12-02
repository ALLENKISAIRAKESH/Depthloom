// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../src/app/App";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe("Depthloom App UI integration", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it("renders empty state, starter samples, controls, and handles preset/reset interactions", async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain("Drop an image to begin.");
    expect(container.textContent).toContain("Prism Sphere");
    expect(container.textContent).toContain("Horizon Ridges");
    expect(container.textContent).toContain("Signal Bust");
    expect(container.textContent).toContain("Private by design.");

    const exportButton = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Export PNG"),
    );
    expect(exportButton?.disabled).toBe(true);

    // Apply "Noir Halftone" preset and verify density output updates to 96 COL
    const noirButton = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Noir Halftone"),
    );
    expect(noirButton).toBeTruthy();

    await act(async () => {
      noirButton?.click();
    });
    expect(container.textContent).toContain("96 COL");

    // Reset restores default 112 COL
    const resetButton = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.trim() === "Reset",
    );
    await act(async () => {
      resetButton?.click();
    });
    expect(container.textContent).toContain("112 COL");

    await act(async () => {
      root.unmount();
    });
  });
});
