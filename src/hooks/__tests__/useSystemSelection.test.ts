import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSystemSelection } from "../useSystemSelection";

it("loads the initial set immediately, skips transient filters and clears empty selections", () => {
  vi.useFakeTimers();
  try {
    const { result, rerender } = renderHook(
      (ids: string[]) => useSystemSelection(ids.map((heating_id) => ({ heating_id }))),
      { initialProps: ["a"] },
    );
    expect(result.current.enabled).toBe(true);
    rerender(["b"]);
    act(() => vi.advanceTimersByTime(200));
    rerender(["c"]);
    act(() => vi.advanceTimersByTime(150));
    expect(result.current.enabled).toBe(false);
    act(() => vi.advanceTimersByTime(150));
    expect(result.current.ids).toEqual(["c"]);
    expect(result.current.enabled).toBe(true);
    rerender([]);
    expect(result.current.ids).toEqual([]);
    expect(result.current.enabled).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
