import { describe, expect, it, vi } from "vitest";

describe("main entry", () => {
  it("mounts the React app into the root element", async () => {
    document.body.innerHTML = '<div id="root"></div>';

    const render = vi.fn();
    const createRoot = vi.fn(() => ({ render }));

    vi.doMock("react-dom/client", () => ({
      default: {
        createRoot
      },
      createRoot
    }));

    await import("./main");

    expect(createRoot).toHaveBeenCalledWith(document.getElementById("root"));
    expect(render).toHaveBeenCalledTimes(1);
  });
});
