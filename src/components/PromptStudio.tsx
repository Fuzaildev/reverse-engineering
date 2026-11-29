import { useState } from 'react'
import { DesignPreview } from './DesignPreview'
import { InlineNotice } from './UiNotice'
import {
  EXAMPLE_PROMPTS,
  MOOD_OPTIONS,
  designsFromModelPlan,
  generateDesignsFromPrompt,
  type DesignMood,
  type GeneratedDesign,
} from '../lib/promptDesign'
import { requestPromptPlan } from '../lib/promptPlan'
import { PRESETS, type PresetId } from '../lib/presets'

type FormatFilter = PresetId | 'all'

const MIN_WORDS = 3

const PROMPT_EXAMPLES: { label: string; prompt: string }[] = [
  { label: 'Spring menu', prompt: EXAMPLE_PROMPTS[0] },
  { label: 'Figma tutorial', prompt: EXAMPLE_PROMPTS[1] },
  { label: 'Quiet quote', prompt: EXAMPLE_PROMPTS[2] },
  { label: 'Tool launch', prompt: EXAMPLE_PROMPTS[3] },
  { label: 'Archive sale', prompt: EXAMPLE_PROMPTS[4] },
  { label: 'Issue twelve', prompt: EXAMPLE_PROMPTS[5] },
  { label: 'LinkedIn banner', prompt: 'LinkedIn banner for a product designer shipping local tools' },
  { label: 'Slide deck', prompt: 'PPT for a coffee shop spring menu launch' },
]

function sizeLabel(id: PresetId) {
  switch (id) {
    case 'ig-post':
      return 'Post'
    case 'ig-story':
      return 'Story'
    case 'yt-thumb':
      return 'Thumbnail'
    case 'x-post':
      return 'X Post'
    case 'li-banner':
      return 'LinkedIn'
    case 'ppt':
      return 'PPT'
    default:
      return id
  }
}

function frameAspect(width: number, height: number) {
  if (width / height < 0.85) return '3 / 4'
  return `${width} / ${height}`
}

interface PromptStudioProps {
  onOpen: (generated: GeneratedDesign) => void | Promise<void>
  compact?: boolean
  initialPrompt?: string
}

export function PromptStudio({ onOpen, compact = false, initialPrompt = '' }: PromptStudioProps) {
  const [prompt, setPrompt] = useState(initialPrompt)
  const [format, setFormat] = useState<FormatFilter>('all')
  const [mood, setMood] = useState<DesignMood>('auto')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<GeneratedDesign[]>([])
  const [intentLabel, setIntentLabel] = useState('')

  const generate = async (nextPrompt = prompt) => {
    const trimmed = nextPrompt.trim()
    if (trimmed.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
      setError(
        `Type at least ${MIN_WORDS} words so we can pick a size and rewrite the layout — for example: spring coffee menu launch.`,
      )
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { intent, results: local } = generateDesignsFromPrompt(trimmed, {
        presetId: format,
        mood,
        limit: compact ? 50 : 60,
      })
      let next = local
      let source = 'on this device'
      try {
        const remote = await requestPromptPlan({
          prompt: trimmed,
          presetId: intent.presetId,
          mood: intent.mood,
        })
        if (remote.ok) {
          const planned = designsFromModelPlan(intent, remote.plan)
          if (planned.length > 0) {
            next = planned
            source = remote.model
          }
        } else if (remote.reason === 'upstream') {
          source = 'on this device, model unavailable'
        }
      } catch {
        source = 'on this device, model unavailable'
      }
      setResults(next)
      const presetLabel = PRESETS.find((p) => p.id === intent.presetId)?.label ?? intent.presetId
      const pages =
        intent.presetId === 'ppt' && next[0]
          ? ` · ${Math.min(...next.map((item) => item.document.pages.length))}–${Math.max(...next.map((item) => item.document.pages.length))} pages`
          : ''
      setIntentLabel(
        `${intent.title} · ${presetLabel}${pages}${intent.mood !== 'auto' ? ` · ${intent.mood}` : ''} · ${source}`,
      )
      if (next.length === 0) {
        setError('No layouts matched that prompt. Try a clearer description or a different size.')
      }
    } catch {
      setError('Something went wrong while generating. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  const openResult = async (item: GeneratedDesign) => {
    try {
      await onOpen(item)
    } catch {
      setError('Couldn’t open that layout in this browser. Free some storage space, then try again.')
    }
  }

  return (
    <section className={`prompt-studio${compact ? ' is-compact' : ''}`}>
      <div className="prompt-studio-head">
        <div>
          <p className="landing-kicker">Prompt Studio</p>
          <h2>{compact ? 'Describe a design' : 'Start from a prompt'}</h2>
          <p className="prompt-studio-lede">
            Describe what you need. With an API key, a model plans each layout from that
            sentence. Without one, Reverse draws the layouts on this device. Open any result and
            edit every layer.
          </p>
        </div>
      </div>

      <form
        className="prompt-studio-form"
        onSubmit={(event) => {
          event.preventDefault()
          void generate()
        }}
      >
        <label className="prompt-studio-field">
          <span className="prompt-studio-label">What should this say?</span>
          <textarea
            rows={compact ? 2 : 3}
            value={prompt}
            placeholder="A spring coffee menu, launching this week"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'prompt-studio-error' : undefined}
            onChange={(event) => {
              setPrompt(event.target.value)
              if (error) setError(null)
            }}
          />
        </label>

        <div className="prompt-studio-controls">
          <div className="prompt-studio-control">
            <span className="prompt-studio-control-label" id="prompt-size-label">
              Size
            </span>
          <div className="filter-row" role="group" aria-labelledby="prompt-size-label">
            <button
              type="button"
              className={format === 'all' ? 'filter active' : 'filter'}
              aria-pressed={format === 'all'}
              onClick={() => setFormat('all')}
            >
              Auto size
            </button>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={format === preset.id ? 'filter active' : 'filter'}
                aria-pressed={format === preset.id}
                onClick={() => setFormat(preset.id)}
              >
                {sizeLabel(preset.id)}
              </button>
            ))}
          </div>
          </div>
          <div className="prompt-studio-control">
            <span className="prompt-studio-control-label" id="prompt-mood-label">
              Mood
            </span>
          <div className="filter-row" role="group" aria-labelledby="prompt-mood-label">
            {MOOD_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={mood === option.id ? 'filter active' : 'filter'}
                aria-pressed={mood === option.id}
                onClick={() => setMood(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          </div>
        </div>

        <div className="prompt-studio-actions">
          <button type="submit" className="prompt-studio-generate" disabled={busy}>
            {busy ? 'Generating…' : 'Generate designs'}
          </button>
          {results.length > 0 ? (
            <button
              type="button"
              className="ghost"
              disabled={busy}
              onClick={() => void generate()}
            >
              Regenerate
            </button>
          ) : null}
        </div>
      </form>

      <div className="prompt-examples" aria-label="Example prompts">
        {PROMPT_EXAMPLES.map((example) => (
          <button
            key={example.prompt}
            type="button"
            className="prompt-example"
            onClick={() => {
              setPrompt(example.prompt)
              void generate(example.prompt)
            }}
          >
            {example.label}
          </button>
        ))}
      </div>

      {error ? (
        <InlineNotice tone="error" className="prompt-studio-error">
          <span id="prompt-studio-error">{error}</span>
        </InlineNotice>
      ) : null}

      {results.length > 0 ? (
        <div className="prompt-results">
          <div className="prompt-results-head">
            <strong>{results.length} finished layouts</strong>
            <span>{intentLabel}</span>
          </div>
          <div className="prompt-results-grid">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="prompt-result-card"
                onClick={() => void openResult(item)}
              >
                <div
                  className="prompt-result-visual"
                  style={{ aspectRatio: frameAspect(item.document.width, item.document.height) }}
                >
                  <DesignPreview
                    className="prompt-result-preview"
                    width={item.document.width}
                    height={item.document.height}
                    background={item.document.background}
                    objects={item.document.objects}
                    title={item.name}
                    fit="meet"
                  />
                  <span className="template-open">Open</span>
                </div>
                <div className="prompt-result-meta">
                  <strong>{item.name}</strong>
                  <span>{item.reason}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
