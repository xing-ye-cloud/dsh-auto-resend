/**
 * dsh-auto-resend — 请求失败后自动重发。
 *
 * 监听 agent/error 标记错误，会话回到 idle 后延迟 delayMs 用 followup
 * 注入一条 user 消息，让模型重新完成上一次请求。
 * 每会话最多 maxAttempts 次，两次之间至少 cooldownMs，防死循环。
 */
import { randomUUID } from 'node:crypto'

import z from '@deepseek-ai/schemastery'

export const name = 'auto-resend'

const DEFAULT_MESSAGE =
    '（自动重试）上一次请求因为网络中断没有成功，请重新完成我刚才的请求。'

/**
 * 配置 schema：DSH 设置 → 插件 → 自动重发 会根据它自动渲染表单，
 * 用户不用手动改 YAML。
 */
export const Config = z.object({
    enabled: z.boolean().default(true).description('总开关'),
    maxAttempts: z.number().step(1).min(0).max(20).default(3).description('每会话最多重发次数'),
    delayMs: z.number().step(100).min(0).max(600000).default(3000).description('失败后等待（毫秒）'),
    cooldownMs: z.number().step(500).min(0).max(3600000).default(15000).description('两次重发最小间隔（毫秒）'),
    message: z.string().default(DEFAULT_MESSAGE).description('重发时发送的提示语'),
})

function userMessage(text) {
    return {
        id: `msg-${randomUUID().replace(/-/g, '')}`,
        role: 'user',
        content: [{ type: 'text', text }],
        source: { kind: 'user' },
    }
}

function isTopLevel(agent) {
    const header = agent?.session?.header
    if (header === undefined || header === null) return false
    if (header.origin === 'subagent') return false
    if (typeof header.delegationDepth === 'number' && header.delegationDepth > 0) return false
    return true
}

export function apply(ctx, config) {
    const opts = {
        enabled: true,
        maxAttempts: 3,
        delayMs: 3000,
        cooldownMs: 15000,
        message: DEFAULT_MESSAGE,
        ...(config ?? {}),
    }
    if (opts.enabled === false) return

    const states = new Map()
    const stateOf = (id) => {
        let s = states.get(id)
        if (s === undefined) {
            s = { count: 0, lastAt: 0, pendingError: false, timer: null }
            states.set(id, s)
        }
        return s
    }

    const offError = ctx.on('agent/error', ({ agent }) => {
        if (agent === undefined || agent === null) return
        if (!isTopLevel(agent)) return
        stateOf(agent.id).pendingError = true
    })

    const offStatus = ctx.on('agent/status', ({ agent, status }) => {
        if (status !== 'idle') return
        if (agent === undefined || agent === null) return
        if (!isTopLevel(agent)) return
        const st = states.get(agent.id)
        if (st === undefined || !st.pendingError) return
        st.pendingError = false
        if (st.count >= Number(opts.maxAttempts)) return
        if (Date.now() - st.lastAt < Number(opts.cooldownMs)) return
        if (st.timer !== null) return
        st.timer = setTimeout(() => {
            st.timer = null
            try {
                agent.followup(userMessage(String(opts.message)))
                st.count += 1
                st.lastAt = Date.now()
            }
            catch {
                /* 会话已关闭：放弃这次重发 */
            }
        }, Number(opts.delayMs))
        if (typeof st.timer.unref === 'function') st.timer.unref()
    })

    return () => {
        if (typeof offError === 'function') offError()
        if (typeof offStatus === 'function') offStatus()
        for (const st of states.values()) if (st.timer !== null) clearTimeout(st.timer)
        states.clear()
    }
}
