import { expect, test } from "bun:test";
import { Window } from "happy-dom";

const boot = new Window({ url: "http://localhost/" });
const slots = globalThis as unknown as Record<string, unknown>;
slots.window = boot;
slots.IS_REACT_ACT_ENVIRONMENT = true;
for (const key of Object.getOwnPropertyNames(boot))
  if (!(key in globalThis)) slots[key] = (boot as never)[key];

const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { useNow } = await import("./stages");
const { tickClock } = await import("../lib/format");

test("the displayed order clock advances until another server sample arrives", async () => {
  const start = 1_700_000_000_000;
  const realNow = Date.now;
  let deviceNow = start + 600_000;
  Date.now = () => deviceNow;
  const container = document.createElement("div");
  const root = createRoot(container);
  function Clock({ serverNow }: { serverNow?: number }) {
    const now = useNow(30_000, serverNow);
    return <span>{now}</span>;
  }
  try {
    tickClock();
    await act(async () => root.render(<Clock serverNow={start} />));
    expect(container.textContent).toBe(String(start));
    deviceNow += 30_000;
    await act(async () => tickClock());
    expect(container.textContent).toBe(String(start + 30_000));
    await act(async () => root.render(<Clock serverNow={start + 31_000} />));
    expect(container.textContent).toBe(String(start + 31_000));
    deviceNow += 30_000;
    await act(async () => tickClock());
    expect(container.textContent).toBe(String(start + 61_000));
    await act(async () => root.render(<Clock />));
    expect(container.textContent).toBe(String(deviceNow));
  } finally {
    await act(async () => root.unmount());
    Date.now = realNow;
    tickClock();
  }
});
