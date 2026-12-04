# dsh-auto-resend

**中文** | [English](README.en.md)

DSH 插件：**请求失败时自动重发一次**。

DSH 自带的 `llm-retry` 在请求层重试 5 次，全失败就把回合判死。这个插件接在后面：
失败后等几秒，自动再发一条，省得你手动重来。

```
✖ 本轮运行失败  DeepSeek Messages transport failed
        ↓  3 秒
▶ （自动重试）上一次请求因为网络中断没有成功，请重新完成我刚才的请求。
```

## 安装

```bash
dsh plugin add github:xing-ye-cloud/dsh-auto-resend
```

本地目录：`dsh plugin add link:D:/Tools/plugins/dsh-auto-resend`

## 配置

装完在「设置 → 插件 → 自动重发」里改，参数表单是自动生成的。

| 字段 | 默认 | 说明 |
|---|---:|---|
| `enabled` | true | 总开关 |
| `maxAttempts` | 3 | 每会话最多重发次数 |
| `delayMs` | 3000 | 失败后等待（毫秒） |
| `cooldownMs` | 15000 | 两次重发最小间隔（毫秒） |
| `message` | 见上 | 重发时发送的提示语 |

## 行为

- 只在 `agent/error` 后触发；用户主动停止不算
- 只处理顶层会话，子代理出错不重发
- 重发是「重新开一轮」，不是逐字重放原请求
- 达到次数上限后安静退出

## 限制

- 网络全断时重发也会失败，最多试 `maxAttempts` 次
- 只在 DSH 0.2.2 系列上验证过
- 没有独立 UI 面板

## 开发

```bash
npm test     # 8 个用例，node:test，无外部依赖
```

## License

MIT © 2026 xing-ye-cloud
