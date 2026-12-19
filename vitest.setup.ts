import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

if (typeof Element !== "undefined") {
  const proto: object = Element.prototype;
  const stubs: Record<string, () => boolean | undefined> = {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  };
  for (const [name, stub] of Object.entries(stubs)) {
    if (!(name in proto)) Object.defineProperty(proto, name, { value: stub, configurable: true });
  }
}

if (!("ResizeObserver" in globalThis)) {
  const noop = () => {};
  const value = class {
    observe = noop;
    unobserve = noop;
    disconnect = noop;
  };
  Object.defineProperty(globalThis, "ResizeObserver", { value, configurable: true });
}

afterEach(cleanup);
