# Changelog

## 0.1.1 — 2026-12-05

修复：`cordis.patch.yml` 里的包名残留旧值 `@local/dsh-auto-resend`，导致从 GitHub 安装后插件无法加载。
现在与他人安装路径一致，重装即可正常启用。

## 0.1.0 — 2026-12-05

首个公开版本。

- 请求失败后自动重发：监听 `agent/error`，会话回到 `idle` 时延迟注入继续指令
- 每会话次数上限 `maxAttempts`、冷却 `cooldownMs`，防止死循环
- 只处理顶层会话，子代理错误不重发
- 配置项：`enabled` / `maxAttempts` / `delayMs` / `cooldownMs` / `message`
- 8 个单元测试（node:test，无外部依赖）