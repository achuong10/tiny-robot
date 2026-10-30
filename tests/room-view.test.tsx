// @vitest-environment happy-dom
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFirstRoom } from "../src/lessons/first-room.ts";
import { createStripRoom, stripDelivery } from "../src/lessons/marked-strip.ts";
import { runPlan } from "../src/domain/world.ts";
import type { World } from "../src/domain/world.ts";
import { RoomView } from "../src/ui/RoomView.tsx";

type Presentation = { world: World; done: () => void };
const fake = vi.hoisted(() => ({
  apps: [] as { resolve: () => void; reject: (error: Error) => void; destroy: ReturnType<typeof vi.fn> }[],
  scenes: [] as { world: World; presentations: Presentation[]; destroy: ReturnType<typeof vi.fn> }[],
}));
vi.mock("pixi.js", () => ({ Application: class {
  canvas = document.createElement("canvas");
  renderer = { resize: vi.fn() };
  destroy = vi.fn(() => this.canvas.remove());
  init() {
    return new Promise<void>((resolve, reject) => { fake.apps.push({ resolve, reject, destroy: this.destroy }); });
  }
} }));
vi.mock("../src/rendering/scene.ts", () => ({ RoomScene: class {
  presentations: Presentation[] = [];
  destroy = vi.fn();
  constructor(_app: unknown, public world: World) { fake.scenes.push(this); }
  present(world: World, _animate: boolean, done: () => void) { this.presentations.push({ world, done }); }
  setOptions() {}
  setMood() {}
  layout() {}
  snap() {}
  headPoint() { return { x: 0, y: 0 }; }
} }));

let container: HTMLDivElement, root: Root;
const props = (world: World, onSettled: (w: World) => void) => ({ world, onSettled, animate: true, mood: "idle" as const,
  speed: 1, reducedMotion: false, bubble: null, stopSignal: 0, summary: `Room energy ${world.energy}.` });
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  fake.apps.length = 0; fake.scenes.length = 0;
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount()); container.remove(); vi.unstubAllGlobals();
});

describe("RoomView presentation lifecycle", () => {
  it("waits for the canvas and presents an unchanged starting world after initialization", async () => {
    const world = createFirstRoom(), settled = vi.fn();
    await act(() => root.render(<RoomView {...props(world, settled)} />));
    expect(settled).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Preparing the room");
    await act(() => fake.apps[0]!.resolve());
    expect(container.querySelector("canvas")).not.toBeNull();
    expect(settled).not.toHaveBeenCalled();
    expect(fake.scenes[0]!.presentations.map(p => p.world)).toEqual([world]);
    await act(() => fake.scenes[0]!.presentations[0]!.done());
    expect(settled).toHaveBeenCalledExactlyOnceWith(world);
  });

  it("does not skip any cross-lesson replay frames while the new renderer loads", async () => {
    const first = createFirstRoom(), start = createStripRoom();
    const worlds = [start, ...runPlan(start, stripDelivery(true)).frames.map(f => f.world)];
    const settled = vi.fn();
    await act(() => root.render(<RoomView {...props(first, settled)} />));
    await act(() => fake.apps[0]!.resolve());
    const stale = fake.scenes[0]!.presentations[0]!.done;
    await act(() => root.render(<RoomView {...props(start, settled)} />));
    expect(fake.scenes[0]!.destroy).toHaveBeenCalledOnce();
    expect(container.querySelector("canvas")).toBeNull();
    expect(settled).not.toHaveBeenCalled();
    await act(stale);
    expect(settled).not.toHaveBeenCalled();
    await act(() => fake.apps[1]!.resolve());
    for (const [i, world] of worlds.entries()) {
      if (i) await act(() => root.render(<RoomView {...props(world, settled)} />));
      expect(settled).toHaveBeenCalledTimes(i);
      expect(fake.scenes[1]!.presentations[i]!.world).toBe(world);
      await act(() => fake.scenes[1]!.presentations[i]!.done());
      expect(settled).toHaveBeenLastCalledWith(world);
    }
    expect(settled.mock.calls.map(([world]) => world)).toEqual(worlds);
    expect(fake.apps).toHaveLength(2);
  });

  it("discards a superseded initialization and presents the latest pending world", async () => {
    const first = createFirstRoom(), start = createStripRoom(), later = runPlan(start, stripDelivery(true)).frames[0]!.world;
    const settled = vi.fn();
    await act(() => root.render(<RoomView {...props(first, settled)} />));
    await act(() => root.render(<RoomView {...props(start, settled)} />));
    await act(() => root.render(<RoomView {...props(later, settled)} />));
    await act(() => fake.apps[0]!.resolve());
    expect(fake.apps[0]!.destroy).toHaveBeenCalledOnce();
    expect(fake.scenes).toHaveLength(0);
    expect(settled).not.toHaveBeenCalled();
    await act(() => fake.apps[1]!.resolve());
    expect(fake.scenes[0]!.presentations.map(p => p.world)).toEqual([later]);
    await act(() => fake.scenes[0]!.presentations[0]!.done());
    expect(settled).toHaveBeenCalledExactlyOnceWith(later);
  });

  it("waits for the surviving initialization under React StrictMode", async () => {
    const world = createFirstRoom(), settled = vi.fn();
    await act(() => root.render(<StrictMode><RoomView {...props(world, settled)} /></StrictMode>));
    expect(fake.apps).toHaveLength(2);
    await act(() => fake.apps[0]!.resolve());
    expect(settled).not.toHaveBeenCalled();
    await act(() => fake.apps[1]!.resolve());
    expect(fake.scenes).toHaveLength(1);
    await act(() => fake.scenes[0]!.presentations[0]!.done());
    expect(settled).toHaveBeenCalledExactlyOnceWith(world);
  });

  it("shows and acknowledges the text fallback on failure, then waits during retry", async () => {
    const world = createFirstRoom(), settled = vi.fn();
    await act(() => root.render(<RoomView {...props(world, settled)} />));
    await act(() => fake.apps[0]!.reject(Error("No graphics context")));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Room energy 40.");
    expect(settled).toHaveBeenCalledExactlyOnceWith(world);
    settled.mockClear();
    await act(() => container.querySelector("button")!.click());
    expect(settled).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Preparing the room");
    await act(() => fake.apps[1]!.resolve());
    await act(() => fake.scenes[0]!.presentations[0]!.done());
    expect(settled).toHaveBeenCalledExactlyOnceWith(world);
  });
});
