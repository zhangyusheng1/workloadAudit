import { once } from "node:events";
import { createApiServer } from "./index.js";

describe("api server", () => {
  it("responds to health, parse, transform, compare, task lookup, and unknown routes", async () => {
    const server = createApiServer();
    server.listen(0);
    await once(server, "listening");

    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthResponse = await fetch(`${baseUrl}/api/health`);
    expect(healthResponse.status).toBe(200);

    const parseResponse = await fetch(`${baseUrl}/api/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "1. 第一条\n2. 第二条" })
    });
    expect(parseResponse.status).toBe(200);
    expect((await parseResponse.json()).items).toEqual(["第一条", "第二条"]);

    const transformResponse = await fetch(`${baseUrl}/api/transform`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentText: "13800138000 页面展示反馈\n第二条正常内容",
        page: 1,
        pageSize: 1
      })
    });
    expect(transformResponse.status).toBe(200);
    const transformPayload = await transformResponse.json();
    expect(transformPayload.taskId).toContain("task-");
    expect(transformPayload.pagination.pageSize).toBe(1);

    const compareResponse = await fetch(`${baseUrl}/api/compare`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentText: "页面展示与链路核查\n资源加载顺序排查",
        historicalText: "页面展示与链路核查\n历史工单核查",
        page: 1,
        pageSize: 1,
        batchSize: 1
      })
    });
    expect(compareResponse.status).toBe(200);
    const comparePayload = await compareResponse.json();
    expect(comparePayload.taskId).toContain("task-");
    expect(comparePayload.summary.batchSize).toBe(1);
    expect(comparePayload.pagination.pageSize).toBe(1);

    const taskResponse = await fetch(`${baseUrl}/api/tasks/${comparePayload.taskId}`);
    expect(taskResponse.status).toBe(200);
    expect((await taskResponse.json()).status).toBe("completed");

    const notFoundResponse = await fetch(`${baseUrl}/api/unknown`);
    expect(notFoundResponse.status).toBe(404);

    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(undefined);
      });
    });
  });
});
