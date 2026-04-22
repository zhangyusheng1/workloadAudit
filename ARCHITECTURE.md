# ARCHITECTURE

## 系统概览

项目围绕两个核心能力建设：

1. 当前文档文本调整
2. 当前文档与历史文档重复率比对

系统采用前后端分层方案：

- 前端负责文件上传、参数配置、任务触发、结果展示、治理看板
- 后端负责文本解析、规则执行、归属地联网查询、重复率计算、任务状态管理
- 规则层负责固定句式改写、敏感词检测、分中心生成、重复率阈值判断

## 关键模块

- `src/app/`：前端单页演示界面
- `src/shared/`：文件解析、公共工具
- `server/index.js`：HTTP 接口入口
- `server/lib/processing.js`：文本调整与重复率处理
- `server/lib/attribution.js`：手机号归属地查询与分中心生成
- `server/lib/tasks.js`：任务状态管理
- `data/examples/`：演示样例数据

## 归属地查询架构

手机号归属地查询必须在后端执行，不允许前端直连第三方接口。

当前后端实现采用“配置驱动适配器”：

- 通过环境变量定义第三方接口地址、请求方式、鉴权头、手机号参数名、返回省份路径、超时时间
- 支持两种 URL 组装方式：
  - 模板方式：`https://example.com/mobile?phone={phone}`
  - 查询参数方式：`https://example.com/mobile` + `phoneQueryKey`
- 查询成功后将省份缓存到号码和号段
- 查询失败时不阻断整批任务，条目分中心直接回退为 `分中心`

## 当前归属地配置项

项目当前支持以下环境变量：

- `MOBILE_ATTRIBUTION_API_URL`
- `MOBILE_ATTRIBUTION_API_METHOD`
- `MOBILE_ATTRIBUTION_API_KEY`
- `MOBILE_ATTRIBUTION_API_KEY_HEADER`
- `MOBILE_ATTRIBUTION_API_KEY_PREFIX`
- `MOBILE_ATTRIBUTION_PHONE_QUERY_KEY`
- `MOBILE_ATTRIBUTION_PROVINCE_PATH`
- `MOBILE_ATTRIBUTION_TIMEOUT_MS`

示例见 [`.env.example`](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/.env.example)。

## 当前阶段边界

已完成：

- 文本类文件上传与解析
- 文本调整与历史比对接口
- 任务进度基础接口
- 归属地查询配置接入骨架
- 查询失败回退策略

未完成：

- 真实生产级接口凭据接入
- 更复杂办公文档格式解析
- 大结果集分页和批处理优化
- 任务状态持久化

## 质量门禁

所有开发变更必须满足：

1. 有对应测试用例
2. `npm run check` 通过后才能继续后续操作
3. 代码符合编码规范
4. Review 记录可追踪
5. PR 走自动化流程
