// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks";
import { ModelManager } from "../src/ui/ModelManager.tsx";
import type { HostState } from "../src/inference/host.ts";
import { DECODING } from "../src/inference/contract.ts";

const catalog = ["gemma", "qwen"].map(id => ({ id, name: id, tier: "Test", url: "https://example.com/model", bytes: 100,
  sha256: "test", file: `${id}.gguf`, source: "Test source", license: "Apache-2.0", licenseUrl: `https://example.com/${id}/license`,
  multiplier: 1, note: "Test catalog", settings: { temperature: 1, topP: 0.95, topK: 64, minP: 0.05,
    contextTokens: 4096, maxOutputTokens: 768, thinking: false, decoding: DECODING } }));
const state: HostState = { catalog, installed: [], runtime: null, runtimeBuild: "test" };
let container: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); vi.stubGlobal("isTauri", true);
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => { await act(() => root.unmount()); container.remove(); clearMocks(); vi.unstubAllGlobals(); });
const render = () => act(() => root.render(<ModelManager state={state} busy={false} loading={false} download={null} error={null}
  onUse={vi.fn()} onDownload={vi.fn()} onRemove={vi.fn()} onCancel={vi.fn()} onClose={vi.fn()} />));
const click = (link: HTMLAnchorElement) => {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  link.dispatchEvent(event); return event;
};

describe("model license links", () => {
  it("opens each native license by catalog ID, never a frontend URL", async () => {
    const invoke = vi.fn(); mockIPC(invoke);
    await render();
    for (const [i, model] of catalog.entries()) {
      const link = container.querySelectorAll("a")[i]!;
      expect(link.getAttribute("aria-label")).toBe(`${model.name} license (${model.license})`);
      let event!: MouseEvent;
      await act(() => { event = click(link); });
      expect(event.defaultPrevented).toBe(true);
      expect(invoke).toHaveBeenLastCalledWith("open_model_license", { id: model.id });
    }
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("shows launcher failures and clears the error on a successful retry", async () => {
    const invoke = vi.fn().mockRejectedValueOnce("No default browser").mockResolvedValue(undefined); mockIPC(invoke);
    await render();
    await act(() => { click(container.querySelector("a")!); });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("No default browser");
    await act(() => { click(container.querySelector("a")!); });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("retains ordinary browser navigation outside the desktop app", async () => {
    vi.stubGlobal("isTauri", false);
    const invoke = vi.fn(); mockIPC(invoke);
    await render();
    const link = container.querySelector("a")!;
    expect(link.href).toBe(catalog[0]!.licenseUrl);
    expect(link.target).toBe("_blank");
    // Observe React's decision, then stop the DOM emulator's default action;
    // exercising a browser link must not perform an external request in tests.
    let prevented: boolean | undefined;
    document.addEventListener("click", event => { prevented = event.defaultPrevented; event.preventDefault(); }, { once: true });
    await act(() => { click(link); });
    expect(prevented).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });
});
