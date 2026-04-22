# 数据结构说明

当前项目尚未落地真实数据库，但已形成逻辑数据结构建议，便于后续服务端实现。

## 逻辑实体

### 任务

- `task_id`
- `task_type`
- `status`
- `created_at`
- `finished_at`
- `operator`

### 文件

- `file_id`
- `task_id`
- `file_name`
- `file_type`
- `file_size`
- `source_type`

### 文本条目

- `item_id`
- `file_id`
- `seq_no`
- `raw_text`
- `normalized_text`
- `center_name`
- `scene_text`
- `check_text`
- `reason_text`

### 敏感命中

- `hit_id`
- `item_id`
- `hit_type`
- `hit_word`
- `hit_span`

### 重复率结果

- `compare_id`
- `current_item_id`
- `target_item_id`
- `compare_scope`
- `similarity_score`
- `risk_level`

### 规则配置

- `rule_id`
- `rule_type`
- `rule_name`
- `rule_version`
- `rule_content`

## 说明

- 演示版可以先用内存结构或本地 JSON 模拟
- 正式引入数据库后，可据此生成真实表结构文档
