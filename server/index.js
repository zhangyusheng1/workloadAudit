import { createServer } from "node:http";
import {
  compareDocuments,
  parseDocumentText,
  transformDocument
} from "./lib/processing.js";
import { TASK_TYPE } from "./lib/task-status.js";
import { completeTask, createTask, failTask, getTask } from "./lib/tasks.js";

const defaultPort = Number(process.env.PORT ?? 8787);

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });

    request.on("error", reject);
  });
}

function normalizePageOptions(payload) {
  return {
    page: Number(payload.page ?? 1),
    pageSize: Number(payload.pageSize ?? 10),
    batchSize: Number(payload.batchSize ?? 50)
  };
}

export function createApiServer() {
  return createServer(async (request, response) => {
    if (!request.url) {
      sendJson(response, 404, { message: "未找到接口。" });
      return;
    }

    if (request.method === "OPTIONS") {
      sendJson(response, 204, {});
      return;
    }

    if (request.method === "GET" && request.url === "/api/health") {
      sendJson(response, 200, { status: "ok" });
      return;
    }

    if (request.method === "POST" && request.url === "/api/transform") {
      try {
        const payload = await readJsonBody(request);
        const options = normalizePageOptions(payload);
        const task = createTask(TASK_TYPE.TRANSFORM, {
          itemCount: parseDocumentText(payload.currentText ?? "").length,
          page: options.page,
          pageSize: options.pageSize
        });
        const result = await transformDocument(payload.currentText ?? "", options);
        completeTask(task.taskId, result.summary);
        sendJson(response, 200, { ...result, taskId: task.taskId });
      } catch (error) {
        const failedTask = createTask(TASK_TYPE.TRANSFORM, { itemCount: 0 });
        failTask(
          failedTask.taskId,
          error instanceof Error ? error.message : "未知错误"
        );
        sendJson(response, 400, {
          message: "文本调整请求失败。",
          error: error instanceof Error ? error.message : "未知错误"
        });
      }
      return;
    }

    if (request.method === "POST" && request.url === "/api/compare") {
      try {
        const payload = await readJsonBody(request);
        const options = normalizePageOptions(payload);
        const task = createTask(TASK_TYPE.COMPARE, {
          currentCount: parseDocumentText(payload.currentText ?? "").length,
          historicalCount: parseDocumentText(payload.historicalText ?? "").length,
          page: options.page,
          pageSize: options.pageSize,
          batchSize: options.batchSize
        });
        const result = await compareDocuments(
          payload.currentText ?? "",
          payload.historicalText ?? "",
          options
        );
        completeTask(task.taskId, result.summary);
        sendJson(response, 200, { ...result, taskId: task.taskId });
      } catch (error) {
        const failedTask = createTask(TASK_TYPE.COMPARE, {
          currentCount: 0,
          historicalCount: 0
        });
        failTask(
          failedTask.taskId,
          error instanceof Error ? error.message : "未知错误"
        );
        sendJson(response, 400, {
          message: "历史比对请求失败。",
          error: error instanceof Error ? error.message : "未知错误"
        });
      }
      return;
    }

    if (request.method === "POST" && request.url === "/api/parse") {
      try {
        const payload = await readJsonBody(request);
        const items = parseDocumentText(payload.text ?? "");
        sendJson(response, 200, { items });
      } catch (error) {
        sendJson(response, 400, {
          message: "文本拆分请求失败。",
          error: error instanceof Error ? error.message : "未知错误"
        });
      }
      return;
    }

    if (request.method === "GET" && request.url.startsWith("/api/tasks/")) {
      const taskId = request.url.replace("/api/tasks/", "");
      const task = getTask(taskId);

      if (!task) {
        sendJson(response, 404, { message: "未找到任务。" });
        return;
      }

      sendJson(response, 200, task);
      return;
    }

    sendJson(response, 404, { message: "未找到接口。" });
  });
}

export function startApiServer(port = defaultPort) {
  const server = createApiServer();
  server.listen(port, () => {
    console.log(`Workload audit API listening on http://localhost:${port}`);
  });
  return server;
}

if (process.env.VITEST !== "true") {
  startApiServer();
}
