# AGENTS

## 仓库用途

本仓库用于开发“工作量稽核调整工具”的演示版，并以 harness 风格维护知识、架构、计划、质量和交付过程。智能体或开发者在此仓库内开展工作时，应保证以下目标同时成立：

- 项目结构清晰，便于继续扩展为正式工程
- 需求、设计、计划、状态和风险都能在文档中追踪
- 任何关键实现选择都能找到对应的业务背景和设计依据

## 必读文档

在开始任何较大改动前，至少先阅读以下文档：

- [ARCHITECTURE.md](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/ARCHITECTURE.md)
- [docs/PRODUCT_SENSE.md](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/docs/PRODUCT_SENSE.md)
- [docs/FRONTEND.md](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/docs/FRONTEND.md)
- [docs/RELIABILITY.md](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/docs/RELIABILITY.md)
- [docs/SECURITY.md](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/docs/SECURITY.md)

## 协作规则

- 产品、技术、执行上下文统一维护在 `docs/` 中。
- 进行中的实施计划放在 `docs/exec-plans/active/`。
- 已完成的实施计划归档到 `docs/exec-plans/completed/`。
- `docs/generated/` 仅放自动生成或派生产物。
- 不要把长期有效的设计决策只写在代码注释里。
- 在修改规则引擎、敏感词过滤、重复率算法时，必须同步更新设计或可靠性文档。
- 所有新增代码必须补充测试用例。
- 测试、规范检查、构建检查未通过时，不得继续推进提交流程。
- 代码必须符合编码规范，不符合规范的实现应直接重写，而不是带问题提交。
- 所有代码变更必须经过 Review，并保存 Review 记录。
- PR 创建必须走自动化链路，不允许长期依赖手工临时操作。

## 分支与 PR 约束

本项目要求具备标准 PR 协作能力，默认遵循以下流程：

1. 从主干切出功能分支，分支名前缀建议使用 `codex/`。
2. 在功能分支内完成代码和文档修改。
3. 自检通过后提交变更，提交说明需明确功能范围。
4. 发起 PR 时应附带：
   - 本次解决的问题
   - 主要实现点
   - 风险与回归点
   - 是否有技术债残留
5. 合并后将对应执行计划转移到 `docs/exec-plans/completed/`，并更新质量评分与技术债记录。

## 交付要求

- 保持 `src/` 下始终有一个可运行的演示应用。
- 敏感词处理和句式转换规则应尽量可配置。
- 大数据量比对优先通过后端完成，前端只承担展示与触发职责。
- 优先采用可解释的规则引擎，后续再扩展模型能力。
- 已完成任务、未完成任务、技术债、质量评分必须在文档中可见。
- 交付前必须通过 `npm run check`。
