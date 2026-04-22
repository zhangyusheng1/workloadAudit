# 2026-04-22 质量门禁建设计划

## 目标

把测试、编码规范、Review 和自动 PR 从口头要求变成仓库级强制约束。

## 已完成任务

- 补充 `vitest` 测试配置
- 补充示例测试用例
- 补充 ESLint 配置
- 补充 CI 工作流
- 补充自动 PR 脚本
- 补充 CODEOWNERS
- 补充 Review 记录模板
- 补充相关治理文档

## 未完成任务

- 安装依赖
- 跑通本地 `npm run check`
- 跑通 GitHub Actions
- 根据真实业务代码补齐更多测试

## 验收标准

- 本地可执行 `npm run lint`
- 本地可执行 `npm run test`
- 本地可执行 `npm run build`
- `npm run check` 可作为统一门禁命令
- 自动 PR 脚本可在门禁通过后创建 PR
