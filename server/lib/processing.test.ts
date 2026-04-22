import {
  calculateSimilarity,
  collectSensitiveHits,
  compareDocuments,
  parseDocumentText,
  sanitizeText,
  transformDocument
} from "./processing.js";

describe("processing", () => {
  it("parses numbered document lines", () => {
    expect(parseDocumentText("1. 第一条\n2) 第二条\n3、第三条")).toEqual([
      "第一条",
      "第二条",
      "第三条"
    ]);
  });

  it("collects sensitive hits for keywords, dates, and work ids", () => {
    const hits = collectSensitiveHits("2026-04-22 工号123456 反馈页面异常");

    expect(hits).toEqual(
      expect.arrayContaining([
        { type: "date", value: "2026-04-22" },
        { type: "workId", value: "123456" },
        { type: "keyword", value: "反馈" },
        { type: "keyword", value: "异常" }
      ])
    );
  });

  it("sanitizes dates, work ids, and banned words", () => {
    expect(sanitizeText("2026-04-22 工号123456 反馈 页面异常")).toBe("页面");
  });

  it("transforms document items and marks review items", async () => {
    const result = await transformDocument(
      "13800138000 页面展示反馈\n普通链路核查，渲染场景，执行逻辑，内容影响办理",
      { page: 1, pageSize: 10 }
    );

    expect(result.summary.total).toBe(2);
    expect(result.summary.reviewCount).toBe(1);
    expect(result.items[0].center).toBe("分中心");
    expect(result.items[0].reviewStatus).toBe("requires_review");
    expect(result.items[1].reviewStatus).toBe("passed");
    expect(result.pagination.totalItems).toBe(2);
  });

  it("compares documents in batches and paginates results", async () => {
    const result = await compareDocuments(
      "页面展示链路核查\n页面展示链路复核\n资源加载顺序排查",
      "页面展示链路核查\n其他历史内容",
      { page: 2, pageSize: 1, batchSize: 2 }
    );

    expect(result.summary.currentTotal).toBe(3);
    expect(result.summary.batchCount).toBe(2);
    expect(result.pagination.page).toBe(2);
    expect(result.pagination.totalPages).toBe(3);
    expect(result.items).toHaveLength(1);
  });

  it("calculates similarity scores", () => {
    expect(calculateSimilarity("页面展示链路", "页面展示链路")).toBe(1);
    expect(calculateSimilarity("页面展示链路", "完全不同内容")).toBeLessThan(0.5);
  });
});
