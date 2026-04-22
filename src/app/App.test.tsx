import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";
import { vi } from "vitest";

function createJsonResponse(payload: unknown, ok = true) {
  return {
    ok,
    json: async () => payload
  } as Response;
}

function mockApiFetch(...responses: Response[]) {
  const originalFetch = globalThis.fetch.bind(globalThis);

  return vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    if (typeof input === "string" && input.startsWith("http://localhost:8787")) {
      const nextResponse = responses.shift();
      if (!nextResponse) {
        throw new Error("Missing mocked API response");
      }
      return Promise.resolve(nextResponse);
    }

    return originalFetch(input as RequestInfo | URL, init);
  });
}

describe("App", () => {
  beforeEach(() => {
    window.location.hash = "#/transform";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the project title and routes", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { name: "Workload Audit Adjustment Tool" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "文本调整" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "历史比对" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "治理看板" })).toBeInTheDocument();
  });

  it("runs transform flow and renders review items", async () => {
    mockApiFetch(
      createJsonResponse({
          taskId: "task-transform",
          items: [
            {
              id: "item-1",
              rawText: "原始文本反馈",
              transformedText:
                "核查业务受理分中心页面展示情况，涉及内容呈现场景，排查链路执行逻辑，确认页面呈现影响业务办理的原因",
              center: "分中心",
              sensitiveHits: [{ type: "keyword", value: "反馈" }],
              reviewStatus: "requires_review",
              reviewReason: "命中敏感信息"
            }
          ],
          duplicateWarnings: [],
          pagination: {
            page: 1,
            pageSize: 5,
            totalItems: 1,
            totalPages: 1,
            hasPrevious: false,
            hasNext: false
          },
          summary: {
            total: 1,
            sensitiveCount: 1,
            duplicateCount: 0,
            reviewCount: 1
          }
        }),
      createJsonResponse({
          taskId: "task-transform",
          taskType: "transform",
          status: "completed",
          progress: 100,
          updatedAt: "2026-04-22T00:00:00.000Z"
        })
    );

    render(<App />);

    fireEvent.change(screen.getByPlaceholderText("支持粘贴文本，按换行拆分为多条内容。"), {
      target: { value: "原始文本反馈" }
    });
    fireEvent.click(screen.getByRole("button", { name: "开始调整" }));

    await waitFor(() => {
      expect(screen.getByText("文本调整已完成。")).toBeInTheDocument();
    });

    expect(screen.getByText("待复核")).toBeInTheDocument();
    expect(screen.getByText(/敏感命中：反馈/)).toBeInTheDocument();
    expect(screen.getByText(/复核原因：命中敏感信息/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "导出调整结果" })).toBeInTheDocument();
    expect(screen.getByText("任务状态：已完成")).toBeInTheDocument();
  });

  it("switches to compare mode and handles request failure", async () => {
    mockApiFetch({ ok: false } as Response);

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "历史比对" }));
    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("支持粘贴历史文本，按换行拆分为多条内容。")
      ).toBeInTheDocument();
    });
    fireEvent.change(screen.getByPlaceholderText("支持粘贴文本，按换行拆分为多条内容。"), {
      target: { value: "当前文本" }
    });
    fireEvent.change(screen.getByPlaceholderText("支持粘贴历史文本，按换行拆分为多条内容。"), {
      target: { value: "历史文本" }
    });
    fireEvent.click(screen.getByRole("button", { name: "开始比对" }));

    await waitFor(() => {
      expect(screen.getByText("接口调用失败，请确认本地服务已启动。")).toBeInTheDocument();
    });
  });

  it("shows governance panels and pr status section", async () => {
    render(<App />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "治理看板" }));
    });

    expect(screen.getByRole("heading", { name: "任务看板" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "未完成任务" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "技术债" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "PR 状态" })).toBeInTheDocument();
  });

  it("handles file upload, compare success, pagination, and compare export", async () => {
    mockApiFetch(
      createJsonResponse({
          taskId: "task-compare",
          items: [
            {
              id: "current-1",
              rawText: "当前文本",
              highestSimilarity: 0.72,
              riskLevel: "high",
              sensitiveHits: [],
              matches: [
                {
                  historicalId: "historical-1",
                  historicalText: "历史文本",
                  similarity: 0.72
                }
              ]
            }
          ],
          pagination: {
            page: 1,
            pageSize: 5,
            totalItems: 6,
            totalPages: 2,
            hasPrevious: false,
            hasNext: true
          },
          summary: {
            currentTotal: 6,
            historicalTotal: 1,
            highRiskCount: 1,
            batchCount: 3,
            batchSize: 2
          }
        }),
      createJsonResponse({
          taskId: "task-compare",
          taskType: "compare",
          status: "completed",
          progress: 100,
          updatedAt: "2026-04-22T00:00:00.000Z"
        }),
      createJsonResponse({
          taskId: "task-compare-page-2",
          items: [
            {
              id: "current-6",
              rawText: "下一页文本",
              highestSimilarity: 0.33,
              riskLevel: "normal",
              sensitiveHits: [],
              matches: [
                {
                  historicalId: "historical-1",
                  historicalText: "历史文本",
                  similarity: 0.33
                }
              ]
            }
          ],
          pagination: {
            page: 2,
            pageSize: 5,
            totalItems: 6,
            totalPages: 2,
            hasPrevious: true,
            hasNext: false
          },
          summary: {
            currentTotal: 6,
            historicalTotal: 1,
            highRiskCount: 1,
            batchCount: 3,
            batchSize: 2
          }
        }),
      createJsonResponse({
          taskId: "task-compare-page-2",
          taskType: "compare",
          status: "completed",
          progress: 100,
          updatedAt: "2026-04-22T00:00:00.000Z"
        })
    );

    Object.defineProperty(URL, "createObjectURL", {
      writable: true,
      value: vi.fn(() => "blob:demo")
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      writable: true,
      value: vi.fn(() => undefined)
    });
    const click = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    const createElement = vi.spyOn(document, "createElement");
    createElement.mockImplementation(((tagName: string) => {
      if (tagName === "a") {
        return {
          click,
          set href(_value: string) {},
          set download(_value: string) {}
        } as unknown as HTMLAnchorElement;
      }

      return originalCreateElement(tagName);
    }) as typeof document.createElement);

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "历史比对" }));
    await waitFor(() => {
      expect(screen.getByLabelText("历史文档上传")).toBeInTheDocument();
    });

    const currentFileInput = screen.getByLabelText("当前文档上传");
    const historicalFileInput = screen.getByLabelText("历史文档上传");
    const currentFile = {
      name: "current.txt",
      size: 5,
      text: vi.fn().mockResolvedValue("第一条\n第二条")
    };
    const historicalFile = {
      name: "history.txt",
      size: 5,
      text: vi.fn().mockResolvedValue("历史第一条")
    };

    await act(async () => {
      fireEvent.change(currentFileInput, {
        target: {
          files: [currentFile]
        }
      });
      fireEvent.change(historicalFileInput, {
        target: {
          files: [historicalFile]
        }
      });
    });

    await waitFor(() => {
      expect(screen.getByText("txt 文件，解析 2 条")).toBeInTheDocument();
      expect(screen.getByText("txt 文件，解析 1 条")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "开始比对" }));

    await waitFor(() => {
      expect(screen.getByText("历史重复率比对已完成。")).toBeInTheDocument();
    });

    expect(screen.getAllByText("当前条目").length).toBeGreaterThan(0);
    expect(screen.getByText("最接近历史内容")).toBeInTheDocument();
    expect(screen.getByText("批处理策略：每批 2 条。")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "下一页" }));

    await waitFor(() => {
      expect(screen.getAllByText("下一页文本").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "导出比对结果" }));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("shows unsupported file type message", async () => {
    render(<App />);

    const currentFileInput = screen.getByLabelText("当前文档上传");
    const unsupportedFile = {
      name: "demo.pdf",
      size: 7,
      text: vi.fn().mockResolvedValue("ignored"),
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8))
    };

    await act(async () => {
      fireEvent.change(currentFileInput, {
        target: {
          files: [unsupportedFile]
        }
      });
    });

    await waitFor(() => {
      expect(
        screen.getByText("当前仅支持 txt、md、csv、json、docx、xlsx 文件。")
      ).toBeInTheDocument();
    });
  });
});
