import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import { parseUploadedFile } from "../shared/file-parsers";

type Route = "transform" | "compare" | "governance";

type SensitiveHit = {
  type: string;
  value: string;
};

type Pagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
};

type TransformItem = {
  id: string;
  rawText: string;
  transformedText: string;
  center: string;
  sensitiveHits: SensitiveHit[];
  reviewStatus: string;
  reviewReason: string;
};

type TransformResponse = {
  taskId: string;
  items: TransformItem[];
  duplicateWarnings: Array<{
    leftId: string;
    rightId: string;
    score: number;
  }>;
  pagination: Pagination;
  summary: {
    total: number;
    sensitiveCount: number;
    duplicateCount: number;
    reviewCount: number;
  };
};

type CompareItem = {
  id: string;
  rawText: string;
  highestSimilarity: number;
  riskLevel: string;
  sensitiveHits: SensitiveHit[];
  matches: Array<{
    historicalId: string;
    historicalText: string;
    similarity: number;
  }>;
};

type CompareResponse = {
  taskId: string;
  items: CompareItem[];
  pagination: Pagination;
  summary: {
    currentTotal: number;
    historicalTotal: number;
    highRiskCount: number;
    batchCount: number;
    batchSize: number;
  };
};

type TaskStatus = {
  taskId: string;
  taskType: string;
  status: string;
  progress: number;
  updatedAt: string;
};

const apiBaseUrl = "http://localhost:8787";
const defaultPageSize = 5;

function getRouteFromHash(): Route {
  const hash = window.location.hash.replace("#/", "");
  if (hash === "compare" || hash === "governance") {
    return hash;
  }
  return "transform";
}

async function postJson<T>(path: string, payload: Record<string, unknown>) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error("接口调用失败，请确认本地服务已启动。");
  }

  return (await response.json()) as T;
}

function highlightSensitiveText(text: string, hits: SensitiveHit[]) {
  if (hits.length === 0) {
    return text;
  }

  const uniqueHits = Array.from(
    new Set(hits.map((hit) => hit.value).filter((value) => value && text.includes(value)))
  );

  if (uniqueHits.length === 0) {
    return text;
  }

  const pattern = new RegExp(
    `(${uniqueHits
      .sort((left, right) => right.length - left.length)
      .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")})`,
    "g"
  );

  return text.split(pattern).map((part, index) =>
    uniqueHits.includes(part) ? <mark key={`${part}-${index}`}>{part}</mark> : part
  );
}

function getStatusLabel(status: string) {
  switch (status) {
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
    default:
      return "处理中";
  }
}

export function App() {
  const [route, setRoute] = useState<Route>(() => getRouteFromHash());
  const [currentText, setCurrentText] = useState("");
  const [historicalText, setHistoricalText] = useState("");
  const [transformResult, setTransformResult] = useState<TransformResponse | null>(null);
  const [compareResult, setCompareResult] = useState<CompareResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState("等待上传文件并发起处理。");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskStatus, setTaskStatus] = useState<TaskStatus | null>(null);
  const [currentFileInfo, setCurrentFileInfo] = useState("未上传文件");
  const [historicalFileInfo, setHistoricalFileInfo] = useState("未上传文件");

  useEffect(() => {
    const onHashChange = () => {
      setRoute(getRouteFromHash());
    };

    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const currentItems = currentText
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const historicalItems = historicalText
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const reviewItems = transformResult?.items.filter(
    (item) => item.reviewStatus !== "passed"
  ) ?? [];

  function navigate(nextRoute: Route) {
    window.location.hash = `/${nextRoute}`;
  }

  function downloadResult(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function loadTaskStatus(taskId: string) {
    const response = await fetch(`${apiBaseUrl}/api/tasks/${taskId}`);
    if (!response.ok) {
      return;
    }
    setTaskStatus((await response.json()) as TaskStatus);
  }

  async function runTransform(page = 1) {
    setIsSubmitting(true);
    setStatusMessage("正在执行文本调整...");

    try {
      const result = await postJson<TransformResponse>("/api/transform", {
        currentText,
        page,
        pageSize: defaultPageSize
      });
      setTransformResult(result);
      setCompareResult(null);
      await loadTaskStatus(result.taskId);
      setStatusMessage("文本调整已完成。");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "文本调整失败，请稍后重试。"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function runCompare(page = 1) {
    setIsSubmitting(true);
    setStatusMessage("正在执行历史重复率比对...");

    try {
      const result = await postJson<CompareResponse>("/api/compare", {
        currentText,
        historicalText,
        page,
        pageSize: defaultPageSize,
        batchSize: 2
      });
      setCompareResult(result);
      setTransformResult(null);
      await loadTaskStatus(result.taskId);
      setStatusMessage("历史重复率比对已完成。");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "历史比对失败，请稍后重试。"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function exportTransformResult() {
    if (!transformResult) {
      return;
    }

    const content = transformResult.items
      .map(
        (item) =>
          `${item.id}. ${item.transformedText}\n审核状态：${item.reviewStatus}\n审核原因：${
            item.reviewReason || "无"
          }`
      )
      .join("\n\n");
    downloadResult("text-adjustment-result.txt", content);
  }

  function exportCompareResult() {
    if (!compareResult) {
      return;
    }

    const content = compareResult.items
      .map(
        (item) =>
          `${item.id}. ${item.rawText}\n最高重复率：${Math.round(
            item.highestSimilarity * 100
          )}%\n最接近历史内容：${item.matches[0]?.historicalText ?? "无"}`
      )
      .join("\n\n");
    downloadResult("historical-comparison-result.txt", content);
  }

  async function handleCurrentFileChange(event: ChangeEvent<HTMLInputElement>) {
    try {
      const parsed = await parseUploadedFile(event.target.files?.[0] ?? null);
      setCurrentText(parsed.text);
      setCurrentFileInfo(`${parsed.sourceType} 文件，解析 ${parsed.itemCount} 条`);
      setStatusMessage("当前文档解析完成。");
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "当前文档解析失败。");
    }
  }

  async function handleHistoricalFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    try {
      const parsed = await parseUploadedFile(event.target.files?.[0] ?? null);
      setHistoricalText(parsed.text);
      setHistoricalFileInfo(`${parsed.sourceType} 文件，解析 ${parsed.itemCount} 条`);
      setStatusMessage("历史文档解析完成。");
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "历史文档解析失败。");
    }
  }

  function renderPagination(pagination: Pagination, onChange: (page: number) => void) {
    if (pagination.totalPages <= 1) {
      return null;
    }

    return (
      <div className="pagination">
        <button
          disabled={!pagination.hasPrevious || isSubmitting}
          onClick={() => onChange(pagination.page - 1)}
          type="button"
        >
          上一页
        </button>
        <span className="meta">
          第 {pagination.page} / {pagination.totalPages} 页，共 {pagination.totalItems} 条
        </span>
        <button
          disabled={!pagination.hasNext || isSubmitting}
          onClick={() => onChange(pagination.page + 1)}
          type="button"
        >
          下一页
        </button>
      </div>
    );
  }

  function renderTransformResult() {
    if (!transformResult) {
      return null;
    }

    return (
      <>
        <div className="stats">
          <div className="stat">
            <strong>{transformResult.summary.total}</strong>
            <span>条目总数</span>
          </div>
          <div className="stat">
            <strong>{transformResult.summary.sensitiveCount}</strong>
            <span>敏感命中</span>
          </div>
          <div className="stat">
            <strong>{transformResult.summary.duplicateCount}</strong>
            <span>内部高重复</span>
          </div>
          <div className="stat">
            <strong>{transformResult.summary.reviewCount}</strong>
            <span>待复核条目</span>
          </div>
        </div>
        <div className="actions">
          <button onClick={exportTransformResult} type="button">
            导出调整结果
          </button>
        </div>
        {renderPagination(transformResult.pagination, runTransform)}
        <ul className="result-list">
          {transformResult.items.map((item) => (
            <li className="result-card" key={item.id}>
              <div className="card-header">
                <span className="meta">分中心：{item.center}</span>
                <span
                  className={
                    item.reviewStatus === "passed" ? "badge badge-ok" : "badge badge-warning"
                  }
                >
                  {item.reviewStatus === "passed" ? "通过" : "待复核"}
                </span>
              </div>
              <p>{item.transformedText}</p>
              {item.sensitiveHits.length > 0 ? (
                <>
                  <p className="warning">
                    敏感命中：{item.sensitiveHits.map((hit) => hit.value).join("、")}
                  </p>
                  <p className="meta">
                    原文高亮：{highlightSensitiveText(item.rawText, item.sensitiveHits)}
                  </p>
                </>
              ) : null}
              {item.reviewReason ? <p className="meta">复核原因：{item.reviewReason}</p> : null}
            </li>
          ))}
        </ul>

        {reviewItems.length > 0 ? (
          <div className="review-block">
            <h3>待复核条目</h3>
            <ul className="simple-list">
              {reviewItems.map((item) => (
                <li key={`review-${item.id}`}>
                  {item.id}：{item.reviewReason}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </>
    );
  }

  function renderCompareResult() {
    if (!compareResult) {
      return null;
    }

    return (
      <>
        <div className="stats">
          <div className="stat">
            <strong>{compareResult.summary.currentTotal}</strong>
            <span>当前条目</span>
          </div>
          <div className="stat">
            <strong>{compareResult.summary.historicalTotal}</strong>
            <span>历史条目</span>
          </div>
          <div className="stat">
            <strong>{compareResult.summary.highRiskCount}</strong>
            <span>高重复条目</span>
          </div>
          <div className="stat">
            <strong>{compareResult.summary.batchCount}</strong>
            <span>分批次数</span>
          </div>
        </div>
        <div className="actions">
          <button onClick={exportCompareResult} type="button">
            导出比对结果
          </button>
        </div>
        <p className="meta">批处理策略：每批 {compareResult.summary.batchSize} 条。</p>
        {renderPagination(compareResult.pagination, runCompare)}
        <ul className="result-list">
          {compareResult.items.map((item) => (
            <li className="result-card" key={item.id}>
              <p>{item.rawText}</p>
              <p className="meta">最高重复率：{Math.round(item.highestSimilarity * 100)}%</p>
              <p className={item.riskLevel === "high" ? "warning" : "meta"}>
                风险等级：{item.riskLevel === "high" ? "高" : "正常"}
              </p>
              {item.sensitiveHits.length > 0 ? (
                <p className="warning">
                  敏感命中：{item.sensitiveHits.map((hit) => hit.value).join("、")}
                </p>
              ) : null}
              {item.matches[0] ? (
                <div className="compare-view">
                  <div>
                    <p className="meta">当前条目</p>
                    <p>{item.rawText}</p>
                  </div>
                  <div>
                    <p className="meta">最接近历史内容</p>
                    <p>{item.matches[0].historicalText}</p>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );
  }

  function renderGovernance(): ReactNode {
    return (
      <section className="governance-grid">
        <article className="panel">
          <h2>任务看板</h2>
          <ul className="simple-list">
            <li>已完成：P0 质量门禁验证</li>
            <li>已完成：P1 前后端最小链路</li>
            <li>已完成：结果分页、批处理和任务状态模型</li>
            <li>进行中：办公文档解析增强</li>
          </ul>
        </article>
        <article className="panel">
          <h2>未完成任务</h2>
          <ul className="simple-list">
            <li>真实归属地联网查询仍保持关闭</li>
            <li>更复杂办公文档格式仍待接入</li>
            <li>自动 PR 真实远程演示仍待执行</li>
          </ul>
        </article>
        <article className="panel">
          <h2>技术债</h2>
          <ul className="simple-list">
            <li>导出格式仍为文本，不是正式文档格式</li>
            <li>任务状态仍保存在内存，未持久化</li>
            <li>归属地能力当前统一回退为分中心</li>
          </ul>
        </article>
        <article className="panel">
          <h2>质量评分</h2>
          <div className="stats compact-stats">
            <div className="stat">
              <strong>41</strong>
              <span>当前文档评分</span>
            </div>
            <div className="stat">
              <strong>通过</strong>
              <span>质量门禁</span>
            </div>
          </div>
        </article>
        <article className="panel">
          <h2>PR 状态</h2>
          <ul className="simple-list">
            <li>本地自动 PR 脚本已存在：`scripts/create-pr.ps1`</li>
            <li>PR 模板和 `CODEOWNERS` 已配置</li>
            <li>当前仍缺一次真实远程创建 PR 的正式演示记录</li>
          </ul>
        </article>
      </section>
    );
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">Harness Demo Workflow</p>
        <h1>Workload Audit Adjustment Tool</h1>
        <p className="lead">
          支持当前工作量文本调整、敏感信息检查、内部重复率校验，以及当前文档与历史文档的重复率比对。
        </p>
      </section>

      <section className="route-switch" aria-label="route switch">
        <button
          className={route === "transform" ? "mode-button active" : "mode-button"}
          onClick={() => navigate("transform")}
          type="button"
        >
          文本调整
        </button>
        <button
          className={route === "compare" ? "mode-button active" : "mode-button"}
          onClick={() => navigate("compare")}
          type="button"
        >
          历史比对
        </button>
        <button
          className={route === "governance" ? "mode-button active" : "mode-button"}
          onClick={() => navigate("governance")}
          type="button"
        >
          治理看板
        </button>
      </section>

      {route !== "governance" ? (
        <section className="workspace">
          <article className="panel">
            <h2>文件输入</h2>
            <label className="field">
              <span>当前文档上传</span>
              <input
                accept=".txt,.md,.csv,.json,.docx,.xlsx"
                onChange={handleCurrentFileChange}
                type="file"
              />
            </label>
            <p className="meta">{currentFileInfo}</p>
            <label className="field">
              <span>当前文档内容</span>
              <textarea
                onChange={(event) => setCurrentText(event.target.value)}
                placeholder="支持粘贴文本，按换行拆分为多条内容。"
                rows={10}
                value={currentText}
              />
            </label>

            {route === "compare" ? (
              <>
                <label className="field">
                  <span>历史文档上传</span>
                  <input
                    accept=".txt,.md,.csv,.json,.docx,.xlsx"
                    onChange={handleHistoricalFileChange}
                    type="file"
                  />
                </label>
                <p className="meta">{historicalFileInfo}</p>
                <label className="field">
                  <span>历史文档内容</span>
                  <textarea
                    onChange={(event) => setHistoricalText(event.target.value)}
                    placeholder="支持粘贴历史文本，按换行拆分为多条内容。"
                    rows={8}
                    value={historicalText}
                  />
                </label>
              </>
            ) : null}

            <div className="actions">
              <button
                disabled={
                  isSubmitting ||
                  currentText.trim().length === 0 ||
                  (route === "compare" && historicalText.trim().length === 0)
                }
                onClick={() => (route === "transform" ? runTransform() : runCompare())}
                type="button"
              >
                {isSubmitting
                  ? "处理中..."
                  : route === "transform"
                    ? "开始调整"
                    : "开始比对"}
              </button>
            </div>
            <p className="status">{statusMessage}</p>

            {taskStatus ? (
              <div className="task-status">
                <p className="meta">任务编号：{taskStatus.taskId}</p>
                <p className="meta">任务类型：{taskStatus.taskType}</p>
                <p className="meta">任务状态：{getStatusLabel(taskStatus.status)}</p>
                <p className="meta">任务进度：{taskStatus.progress}%</p>
              </div>
            ) : null}

            <div className="preview">
              <h3>条目预览</h3>
              <p className="meta">当前文档：{currentItems.length} 条</p>
              {route === "compare" ? (
                <p className="meta">历史文档：{historicalItems.length} 条</p>
              ) : null}
              <ul className="preview-list">
                {currentItems.slice(0, 4).map((item, index) => (
                  <li key={`current-preview-${index + 1}`}>{item}</li>
                ))}
              </ul>
            </div>
          </article>

          <article className="panel">
            <h2>结果总览</h2>
            {route === "transform" ? renderTransformResult() : null}
            {route === "compare" ? renderCompareResult() : null}
            {!transformResult && !compareResult ? (
              <div className="empty-state">
                <p>当前还没有处理结果。</p>
                <p>请先上传文件或粘贴文本，再发起处理。</p>
              </div>
            ) : null}
          </article>
        </section>
      ) : null}

      {renderGovernance()}
    </main>
  );
}
