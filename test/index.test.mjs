/**
 * dsh-auto-resend 单元测试
 *
 * 用假的 ctx / agent 驱动插件逻辑，不依赖 DSH 运行时。
 * 运行：npm test（或 node --test test/）
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { apply } from '../index.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 造一个最小的 ctx：只实现 on(name, fn)，并记下回调。 */
function makeCtx() {
    const handlers = {}
    return {
        handlers,
        on(name, fn) {
            handlers[name] = fn
            return () => { delete handlers[name] }
        },
    }
}

/** 造一个顶层会话对象；followup 只计数，不真的发消息。 */
function makeAgent(id = 'sess-1', origin = 'user', depth = 0) {
    const sent = []
    return {
        id,
        sent,
        session: { header: { origin, delegationDepth: depth } },
        followup(message) { sent.push(message) },
    }
}

const emitError = (ctx, agent) => ctx.handlers['agent/error']({ agent })
const emitIdle = (ctx, agent) => ctx.handlers['agent/status']({ agent, status: 'idle' })

test('一次出错后自动重发一条消息', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { delayMs: 10, cooldownMs: 0, maxAttempts: 3 })

    emitError(ctx, agent)
    emitIdle(ctx, agent)
    await sleep(60)

    assert.equal(agent.sent.length, 1)
    assert.equal(agent.sent[0].role, 'user')
    assert.equal(agent.sent[0].content[0].type, 'text')
    assert.ok(agent.sent[0].content[0].text.length > 0)
})

test('达到 maxAttempts 后停止重发', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { delayMs: 10, cooldownMs: 0, maxAttempts: 2 })

    for (let i = 0; i < 4; i += 1) {
        emitError(ctx, agent)
        emitIdle(ctx, agent)
        await sleep(40)
    }

    assert.equal(agent.sent.length, 2, '超过上限后不应继续重发')
})

test('冷却期内不重复重发', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { delayMs: 5, cooldownMs: 10000, maxAttempts: 5 })

    emitError(ctx, agent)
    emitIdle(ctx, agent)
    await sleep(40)
    emitError(ctx, agent)
    emitIdle(ctx, agent)
    await sleep(40)

    assert.equal(agent.sent.length, 1, '冷却未过时第二次不应触发')
})

test('子代理出错不触发重发', async () => {
    const ctx = makeCtx()
    const sub = makeAgent('sess-sub', 'subagent')
    apply(ctx, { delayMs: 5, cooldownMs: 0, maxAttempts: 3 })

    emitError(ctx, sub)
    emitIdle(ctx, sub)
    await sleep(40)

    assert.equal(sub.sent.length, 0)
})

test('非 idle 状态不触发重发', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { delayMs: 5, cooldownMs: 0, maxAttempts: 3 })

    emitError(ctx, agent)
    ctx.handlers['agent/status']({ agent, status: 'running' })
    await sleep(40)

    assert.equal(agent.sent.length, 0)
})

test('enabled=false 时完全不动作', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { enabled: false })

    assert.equal(Object.keys(ctx.handlers).length, 0, '关闭时不应注册任何监听')
    assert.equal(agent.sent.length, 0)
})

test('dispose 后注销所有监听', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    const dispose = apply(ctx, { delayMs: 5, cooldownMs: 0, maxAttempts: 3 })

    assert.equal(typeof ctx.handlers['agent/error'], 'function')
    dispose()
    assert.equal(ctx.handlers['agent/error'], undefined)
    assert.equal(ctx.handlers['agent/status'], undefined)
    assert.equal(agent.sent.length, 0)
})

test('自定义提示语会原样注入', async () => {
    const ctx = makeCtx()
    const agent = makeAgent()
    apply(ctx, { delayMs: 5, cooldownMs: 0, maxAttempts: 1, message: '继续刚才的任务' })

    emitError(ctx, agent)
    emitIdle(ctx, agent)
    await sleep(40)

    assert.equal(agent.sent[0].content[0].text, '继续刚才的任务')
})
