# 自动化流程

## 自动 PR 要求
本项目必须具备自动发起 PR 的能力。

当前支持两种方式：
1. 本地脚本：`npm run pr:auto`
2. GitHub Actions：`Auto PR` 工作流

## 默认基线分支
- 仓库长期默认分支为 `main`
- 本地 `pr:auto` 脚本默认以 `main` 作为 base
- `Auto PR` workflow 的 `base` 输入默认值也为 `main`

## 触发路径
- 本地自动 PR：功能分支 -> `npm run check` -> `gh pr create --base main`
- 远程自动 PR：将功能分支推送到 GitHub -> 在 `main` 分支上触发 `Auto PR` workflow -> 创建指向 `main` 的 PR

## 环境兜底
- 当本机环境存在失效的 `HTTP_PROXY` / `HTTPS_PROXY`，例如 `127.0.0.1:9` 时，本地 `pr:auto` 脚本会在执行 `gh pr create` 前自动清理
- 该规则用于规避 GitHub CLI 被无效代理阻断，保证自动 PR 的本地路径可复用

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
