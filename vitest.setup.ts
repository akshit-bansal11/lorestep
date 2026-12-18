import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

if (typeof Element !== "undefined") {
  const proto = Element.prototype;
  for (const [name, value] of Object.entries({
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => {},
  })) {
    if (!(name in proto)) Object.defineProperty(proto, name, { value, configurable: true });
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
