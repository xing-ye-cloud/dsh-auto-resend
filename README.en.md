# dsh-auto-resend

[中文](README.md) | **English**

A DSH plugin: **re-sends the request when a turn fails.**

DSH's built-in `llm-retry` retries at the request layer, 5 times. When those fail, the turn is
marked as failed. This plugin picks it up from there: waits a few seconds, then sends the request again.

```
✖ turn failed   DeepSeek Messages transport failed
        ↓  3 s
▶ （auto-retry）the previous request failed; please complete it again.
```

## Install

```bash
dsh plugin add github:xing-ye-cloud/dsh-auto-resend
```

Local directory: `dsh plugin add link:D:/Tools/plugins/dsh-auto-resend`

## Configuration

Edit it in Settings → Plugins → Auto resend; the form is generated from the schema.

| Field | Default | Meaning |
|---|---:|---|
| `enabled` | true | master switch |
| `maxAttempts` | 3 | max resends per session |
| `delayMs` | 3000 | wait before resending (ms) |
| `cooldownMs` | 15000 | minimum gap between resends (ms) |
| `message` | see above | text injected when resending |

## Behaviour

- Triggered only by `agent/error`; a user stop does not count
- Top-level sessions only; subagent errors are ignored
- A resend starts a new turn rather than replaying the original request
- Stops quietly once the attempt cap is reached

## Limitations

- If the network is fully down the resend fails too, up to `maxAttempts`
- Verified on the DSH 0.2.2 series only
- No standalone UI panel

## Development

```bash
npm test     # 8 cases, node:test, no external dependencies
```

## License

MIT © 2026 xing-ye-cloud
