import { describe, expect, it } from "vitest";

import { collectAllPages } from "../src/http/pagination";

describe("collectAllPages", () => {
  it("collects all pages using next_page", async () => {
    const pages = new Map<string, { items: number[]; next_page?: string | null; object: "list"; url: string }>([
      ["start", { object: "list", items: [1, 2], next_page: "page2", url: "start" }],
      ["page2", { object: "list", items: [3], next_page: "page3", url: "page2" }],
      ["page3", { object: "list", items: [4, 5], next_page: null, url: "page3" }]
    ]);

    const result = await collectAllPages("start", async (path) => {
      const page = pages.get(path);
      if (!page) {
        throw new Error("missing page");
      }
      return page;
    });

    expect(result).toEqual([1, 2, 3, 4, 5]);
  });
});
