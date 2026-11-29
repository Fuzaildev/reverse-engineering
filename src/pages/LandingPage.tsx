import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DesignPreview } from '../components/DesignPreview'
import { PromptStudio } from '../components/PromptStudio'
import { ReverseMark } from '../components/ReverseMark'
import { saveDesign } from '../lib/db'
import type { GeneratedDesign } from '../lib/promptDesign'
import { PRESETS, type PresetId } from '../lib/presets'
import { TEMPLATES } from '../templates'

type Filter = 'all' | PresetId

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ig-post', label: 'Post' },
  { id: 'ig-story', label: 'Story' },
  { id: 'yt-thumb', label: 'Thumbnail' },
  { id: 'x-post', label: 'X' },
]

const DNA_SAMPLES = TEMPLATES.slice(0, 3)

export function LandingPage() {
  const navigate = useNavigate()
  const heroRef = useRef<HTMLElement>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [index, setIndex] = useState(0)
  const [navSolid, setNavSolid] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  const openGenerated = async (generated: GeneratedDesign) => {
    await saveDesign(generated.document)
    navigate(`/edit/${generated.document.id}`)
  }

  const shown = useMemo(
    () => (filter === 'all' ? TEMPLATES : TEMPLATES.filter((template) => template.presetId === filter)),
    [filter],
  )

  const active = shown[index] ?? shown[0]
  const activePreset = PRESETS.find((preset) => preset.id === active?.presetId)
  const support = shown.filter((_, i) => i !== index).slice(0, 2)

  useEffect(() => {
    const updateNav = () => {
      const hero = heroRef.current
      if (!hero) return
      setNavSolid(window.scrollY > Math.max(hero.offsetHeight - 72, 120))
    }
    updateNav()
    window.addEventListener('scroll', updateNav, { passive: true })
    window.addEventListener('resize', updateNav)
    return () => {
      window.removeEventListener('scroll', updateNav)
      window.removeEventListener('resize', updateNav)
    }
  }, [])

  useEffect(() => {
    if (shown.length === 0) {
      setIndex(0)
      return
    }
    if (index >= shown.length) setIndex(0)
  }, [shown, index])

  const chooseFilter = (next: Filter) => {
    setFilter(next)
    setIndex(0)
  }

  const step = (delta: number) => {
    if (shown.length === 0) return
    setIndex((current) => (current + delta + shown.length) % shown.length)
  }

  return (
    <div className="landing">
      <header className={`landing-nav ${navSolid ? 'is-solid' : 'landing-nav-overlay'}`}>
        <Link to="/" className="landing-mark" aria-label="Reverse home">
          <ReverseMark />
          Reverse
        </Link>
        <div className="landing-nav-actions">
          <button
            type="button"
            className="landing-nav-menu-btn"
            aria-expanded={navOpen}
            aria-controls="landing-nav-menu"
            onClick={() => setNavOpen((open) => !open)}
          >
            {navOpen ? 'Close' : 'Menu'}
          </button>
          <nav
            id="landing-nav-menu"
            className={`landing-nav-links${navOpen ? ' is-open' : ''}`}
            aria-label="Page"
          >
            <a href="#prompt" onClick={() => setNavOpen(false)}>
              Prompt Studio
            </a>
            <a href="#dna" onClick={() => setNavOpen(false)}>
              Composition DNA
            </a>
            <a href="#wall" onClick={() => setNavOpen(false)}>
              Templates
            </a>
            <Link to="/bulk" onClick={() => setNavOpen(false)}>
              Bulk
            </Link>
            <Link to="/create" className="landing-nav-cta" onClick={() => setNavOpen(false)}>
              Open studio
            </Link>
          </nav>
        </div>
      </header>

      <section ref={heroRef} className="landing-hero-bleed" aria-label="Introduction">
        <div className="landing-hero-atmosphere" aria-hidden />
        <div className="landing-hero-grid">
          <div className="landing-hero-copy landing-hero-copy-bleed">
            <p className="landing-brand-signal">Reverse</p>
            <h1>
              Better layouts.
              <span className="landing-hero-line2">More control.</span>
            </h1>
            <p className="landing-lead">
              Editable social graphics with Prompt Studio and Composition DNA — local-first, on
              this device.
            </p>
            <div className="landing-cta-row">
              <Link to="/create" className="landing-cta">
                Open studio
              </Link>
              <a href="#wall" className="landing-cta landing-cta-quiet">
                Browse templates
              </a>
            </div>
            <p className="landing-hero-meta">
              {TEMPLATES.length} templates · no upload · MIT
            </p>
          </div>

          {active ? (
            <div className="landing-hero-visual">
              <div
                className="landing-hero-canvas"
                tabIndex={0}
                role="region"
                aria-label={`${active.name}, ${active.category}`}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight') step(1)
                  if (event.key === 'ArrowLeft') step(-1)
                }}
              >
                <div className="landing-hero-canvas-meta">
                  <span>{active.name}</span>
                  <span className="numeric">
                    {active.document.width}×{active.document.height}
                  </span>
                </div>
                <div
                  className={`landing-hero-sheet${active.document.width / active.document.height > 1.05 ? ' is-wide' : ' is-tall'}`}
                  key={`${active.id}-${index}`}
                >
                  <DesignPreview
                    className="landing-hero-preview"
                    fit="meet"
                    width={active.document.width}
                    height={active.document.height}
                    background={active.document.background}
                    objects={active.document.objects}
                    title={active.name}
                  />
                </div>
                <div className="landing-hero-canvas-foot">
                  <div className="landing-hero-canvas-actions">
                    <button type="button" onClick={() => step(-1)} aria-label="Previous layout">
                      Prev
                    </button>
                    <button type="button" onClick={() => step(1)} aria-label="Next layout">
                      Next
                    </button>
                  </div>
                  <div>
                    <strong>{active.name}</strong>
                    <span>
                      {active.category}
                      {activePreset ? ` · ${activePreset.label}` : ''}
                    </span>
                  </div>
                  <Link to={`/create?template=${active.id}`} className="landing-cta landing-cta-sm">
                    Edit this
                  </Link>
                </div>
              </div>

              {support.length > 0 ? (
                <div className="landing-hero-satellites">
                  {support.map((template, i) => (
                    <button
                      key={template.id}
                      type="button"
                      className={`landing-satellite landing-satellite-${i + 1}`}
                      onClick={() => setIndex(shown.findIndex((item) => item.id === template.id))}
                      aria-label={`Show ${template.name}`}
                    >
                      <DesignPreview
                        width={template.document.width}
                        height={template.document.height}
                        background={template.document.background}
                        objects={template.document.objects}
                        title={template.name}
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <section className="landing-strip" aria-label="Capabilities">
        <p>
          <strong>Prompt Studio</strong>
          <span>Describe a layout, open it editable</span>
        </p>
        <p>
          <strong>Composition DNA</strong>
          <span>Keep structure across formats</span>
        </p>
        <p>
          <strong>Local-first</strong>
          <span>Files stay in this browser</span>
        </p>
      </section>

      <section className="landing-prompt" id="prompt">
        <PromptStudio onOpen={openGenerated} />
      </section>

      <section className="landing-dna" id="dna">
        <div className="landing-wall-head">
          <div>
            <p className="landing-kicker">Composition DNA</p>
            <h2>Keep the structure. Change the expression.</h2>
            <p className="landing-section-lede">
              Detect roles and hierarchy, then reflow or transplant a composition without starting
              over.
            </p>
          </div>
        </div>
        <div className="landing-dna-grid">
          {DNA_SAMPLES.map((template, i) => (
            <article key={template.id} className="landing-dna-card">
              <div className="landing-dna-preview">
                <DesignPreview
                  width={template.document.width}
                  height={template.document.height}
                  background={template.document.background}
                  objects={template.document.objects}
                  title={template.name}
                />
              </div>
              <div className="landing-dna-meta">
                <span className="landing-dna-step">{String(i + 1).padStart(2, '0')}</span>
                <strong>
                  {i === 0 ? 'Original composition' : i === 1 ? 'Roles and hierarchy' : 'Reflowed variation'}
                </strong>
                <p>
                  {i === 0
                    ? 'A finished social layout you can open and edit.'
                    : i === 1
                      ? 'Headline, supporting copy, and frame roles stay readable.'
                      : 'Same DNA, adapted for another format or hierarchy twin.'}
                </p>
                <Link to={`/create?template=${template.id}`} className="landing-text-link">
                  Edit {template.name}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-wall" id="wall">
        <div className="landing-wall-head">
          <div>
            <p className="landing-kicker">Templates</p>
            <h2>Every layout is a file you can finish.</h2>
          </div>
          <Link to="/create" className="landing-text-link">
            Browse all {TEMPLATES.length}
          </Link>
        </div>

        <div className="landing-filters" role="toolbar" aria-label="Filter layouts">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              className={filter === item.id ? 'is-active' : undefined}
              onClick={() => chooseFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
          <span className="landing-filter-count">{shown.length} showing</span>
        </div>

        <div className="landing-wall-grid">
          {shown.map((template) => {
            const preset = PRESETS.find((item) => item.id === template.presetId)
            return (
              <Link
                key={template.id}
                to={`/create?template=${template.id}`}
                className="landing-wall-card"
                data-preset={template.presetId}
              >
                <DesignPreview
                  className="landing-wall-preview"
                  width={template.document.width}
                  height={template.document.height}
                  background={template.document.background}
                  objects={template.document.objects}
                  title={template.name}
                />
                <div className="landing-wall-meta">
                  <strong>{template.name}</strong>
                  <span>
                    {template.category}
                    {preset ? ` · ${preset.width}×${preset.height}` : ''}
                  </span>
                  <em>Edit</em>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="landing-sizes" id="sizes">
        <div className="landing-wall-head">
          <div>
            <p className="landing-kicker">Formats</p>
            <h2>The right canvas. Real pixels.</h2>
          </div>
          <Link to="/create" className="landing-text-link">
            Start blank
          </Link>
        </div>
        <ul>
          {PRESETS.map((preset) => (
            <li key={preset.id}>
              <Link to={`/create?preset=${preset.id}`} data-preset={preset.id}>
                <span className="landing-size-frame" aria-hidden>
                  <b>{preset.description}</b>
                </span>
                <strong>{preset.label}</strong>
                <em>
                  {preset.width} × {preset.height}
                </em>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="landing-close">
        <div>
          <p className="landing-kicker">On this machine</p>
          <h2>Open the studio.</h2>
          <p>Designs stay in this browser. Nothing is uploaded.</p>
        </div>
        <Link to="/create" className="landing-cta">
          Open studio
        </Link>
      </section>

      <footer className="landing-footer">
        <span>Reverse</span>
        <span className="landing-footer-meta">MIT · Local-first · {TEMPLATES.length} templates</span>
      </footer>
    </div>
  )
}
