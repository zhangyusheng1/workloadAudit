# 自动化流程

## 自动 PR 要求

本项目必须具备自动发起 PR 的能力。

当前支持两种方式：

1. 本地脚本：`npm run pr:auto`
2. GitHub Actions：`Auto PR` 工作流

## 自动 PR 前置条件

- 当前分支已经推送到远程
- `npm run check` 执行通过
- 目标基线分支存在
- `gh` 认证有效，或由 GitHub Actions Token 执行

## 自动 PR 阻断规则

- 测试未通过时禁止创建 PR
- 覆盖率未达标时禁止创建 PR
- 代码规范检查未通过时禁止创建 PR
- Review 记录未补齐时不应进入合并阶段
