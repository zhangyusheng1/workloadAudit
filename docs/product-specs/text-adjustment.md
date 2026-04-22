# 文本调整功能规格

## 功能目标
对上传文档中的原始工作量文本进行整体调整，使输出统一符合目标句式，并满足敏感信息和重复率约束。

## 输入
- 当前文档文本
- 文档中的号码信息
- 后端规则引擎处理结果

## 输出
- 调整后的文本列表
- 敏感命中结果
- 内部重复率结果
- 待人工复核条目

## 目标句式
统一输出为：

`核查业务受理XXX分中心XXXXX情况，涉及XXXX场景，排查XXXXX，确认XXXX的原因`

## 核心规则

### 规则一：分中心生成
- 从条目中提取号码
- 当前阶段默认不联网查询
- 当前阶段统一输出 `分中心`
- 后续如恢复联网查询，再按 `省份 + 分中心` 生成结果

### 规则二：失败兜底
- 当前阶段所有条目统一输出 `分中心`
- 后续即使恢复联网查询，单条查询失败也不能影响整批任务

### 规则三：敏感信息限制
输出中不得包含：
- 具体日期
- 工号
- 指定敏感词

### 规则四：内部重复率限制
当前文档内部任意两条内容重复率不得高于 50%。

## 文件输入范围
当前前端已支持以下格式：
- `txt`
- `md`
- `csv`
- `json`
- `docx`
- `xlsx`

其中：
- `txt/md/csv/json` 直接按文本或结构化内容拆分
- `docx` 提取纯文本后按行拆分
- `xlsx` 提取单元格内容后按条目拆分

## 归属地配置状态
归属地服务保留为可配置能力，但当前默认关闭。

相关环境变量包括：
- `MOBILE_ATTRIBUTION_ENABLED`
- `MOBILE_ATTRIBUTION_PROVIDER`
- `MOBILE_ATTRIBUTION_API_URL`
- `MOBILE_ATTRIBUTION_API_METHOD`
- `MOBILE_ATTRIBUTION_API_KEY`
- `MOBILE_ATTRIBUTION_API_KEY_HEADER`
- `MOBILE_ATTRIBUTION_API_KEY_PREFIX`
- `MOBILE_ATTRIBUTION_PHONE_QUERY_KEY`
- `MOBILE_ATTRIBUTION_PROVINCE_PATH`
- `MOBILE_ATTRIBUTION_TIMEOUT_MS`

示例配置见 [.env.example](/C:/Users/AI/Desktop/学习/codex/工作量稽核工具/.env.example)。

当前默认配置为：
- `MOBILE_ATTRIBUTION_ENABLED=false`

## 非目标
- 当前阶段不要求前端直连归属地接口
- 当前阶段不要求大模型参与基础改写
