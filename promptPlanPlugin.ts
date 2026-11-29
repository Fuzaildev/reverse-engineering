import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const PRESET_IDS = new Set(['ig-post', 'ig-story', 'yt-thumb', 'x-post', 'li-banner', 'ppt'])

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(body))
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > 12_000) throw new Error('body too large')
    chunks.push(buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}

export function promptPlanPlugin(): Plugin {
  return {
    name: 'prompt-plan',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0]
        if (url !== '/api/prompt-plan') return next()
        if (req.method !== 'POST') {
          send(res, 405, { ok: false, reason: 'invalid' })
          return
        }
        const key = process.env.LLM_API_KEY?.trim()
        if (!key) {
          send(res, 200, { ok: false, reason: 'unconfigured' })
          return
        }
        try {
          const body = await readBody(req)
          const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
          const presetId = typeof record.presetId === 'string' && PRESET_IDS.has(record.presetId) ? record.presetId : ''
          const prompt = typeof record.prompt === 'string' ? record.prompt : ''
          const system = typeof record.system === 'string' ? record.system.slice(0, 4000) : ''
          if (!presetId || prompt.trim().length < 3 || !system) {
            send(res, 400, { ok: false, reason: 'invalid' })
            return
          }
          const base = (process.env.LLM_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/$/, '')
          const model = process.env.LLM_MODEL?.trim() || 'gpt-4o-mini'
          const upstream = await fetch(`${base}/chat/completions`, {
            method: 'POST',
            headers: {
              authorization: `Bearer ${key}`,
              'content-type': 'application/json',
            },
            body: JSON.stringify({
              model,
              temperature: 0.8,
              messages: [
                { role: 'system', content: system },
                { role: 'user', content: prompt.replace(/\s+/g, ' ').trim().slice(0, 500) },
              ],
            }),
          })
          if (!upstream.ok) {
            send(res, 200, { ok: false, reason: 'upstream' })
            return
          }
          const payload = (await upstream.json()) as {
            choices?: Array<{ message?: { content?: string } }>
          }
          const content = payload.choices?.[0]?.message?.content
          if (typeof content !== 'string') {
            send(res, 200, { ok: false, reason: 'invalid' })
            return
          }
          const start = content.indexOf('{')
          const end = content.lastIndexOf('}')
          if (start < 0 || end <= start) {
            send(res, 200, { ok: false, reason: 'invalid' })
            return
          }
          send(res, 200, { ok: true, model, plan: JSON.parse(content.slice(start, end + 1)) })
        } catch {
          send(res, 200, { ok: false, reason: 'upstream' })
        }
      })
    },
  }
}
