# SECURITY

本文档记录项目对敏感信息和外部接口接入的安全约束。

## 敏感内容范围

必须检测或拦截的内容包括：

- 具体日期
- 工号
- 指定敏感词
- 手机号等可识别个人信息

## 基本原则

- 原始文档仅用于本次任务处理
- 前端不直连归属地第三方接口
- 第三方接口密钥只保存在服务端环境变量
- 服务端日志中不输出完整手机号和完整第三方返回体
- 导出前再次执行敏感信息校验

## 归属地接口安全要求

- 使用环境变量传入接口地址和密钥，不把密钥写死在代码里
- 支持自定义鉴权头，避免把供应商实现细节暴露到前端
- 只提取省份等必要字段，不把第三方原始响应直接透传
- 查询失败时只返回业务需要的回退结果 `分中心`

## 当前配置项

- `MOBILE_ATTRIBUTION_API_URL`
- `MOBILE_ATTRIBUTION_API_METHOD`
- `MOBILE_ATTRIBUTION_API_KEY`
- `MOBILE_ATTRIBUTION_API_KEY_HEADER`
- `MOBILE_ATTRIBUTION_API_KEY_PREFIX`
- `MOBILE_ATTRIBUTION_PHONE_QUERY_KEY`
- `MOBILE_ATTRIBUTION_PROVINCE_PATH`
- `MOBILE_ATTRIBUTION_TIMEOUT_MS`

## 后续要求

- 接入真实第三方服务前，先完成凭据存放方案确认
- 如进入内网或生产环境，需要补充操作审计和密钥轮换要求
