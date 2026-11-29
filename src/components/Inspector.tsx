import { useRef } from 'react'
import {
  applyBlendMode,
  applyShadow,
  applyStroke,
  setObjectTransform,
} from '../lib/advancedEdit'
import {
  applyDocumentTheme,
  applyTextStylePreset,
  panActiveImageCrop,
  patchActive,
  relinkActiveImageFromFile,
  resetActiveImageCrop,
  setActiveImageCropInsets,
  setActiveImageFit,
  setActiveImageFrameSize,
} from '../lib/commands'
import { ROLE_OPTIONS } from '../lib/compositionLab'
import type { BlendMode, ImageFit, LayerRole } from '../lib/designSchema'
import { TEXT_STYLE_PRESETS } from '../lib/designSchema'
import { FONT_CHOICES, fontLabel, matchFontChoice } from '../lib/fonts'
import { rewriteCopy, type WriteAction } from '../lib/promptDesign'
import { useEditorStore } from '../store/editorStore'

const WRITE_ACTIONS: { id: WriteAction; label: string }[] = [
  { id: 'shorten', label: 'Shorten' },
  { id: 'expand', label: 'Expand' },
  { id: 'punchier', label: 'Punchier' },
  { id: 'softer', label: 'Softer' },
  { id: 'titlecase', label: 'Title' },
  { id: 'uppercase', label: 'Caps' },
]

const THEMES = [
  { id: 'bold' as const, label: 'Bold' },
  { id: 'soft' as const, label: 'Soft' },
  { id: 'dark' as const, label: 'Dark' },
  { id: 'bright' as const, label: 'Bright' },
  { id: 'editorial' as const, label: 'Editorial' },
]

const BLENDS: BlendMode[] = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'soft-light',
  'hard-light',
  'difference',
]

export function Inspector() {
  const selection = useEditorStore((s) => s.selection)
  const relinkInputRef = useRef<HTMLInputElement>(null)

  if (!selection) {
    return (
      <section className="inspector">
        <h2>Properties</h2>
        <p className="muted">Select type or a shape to edit fill, size, and effects.</p>
        <ThemePanel />
      </section>
    )
  }

  const single = selection.count === 1
  const isText = single && selection.type === 'text'
  const isImage = single && selection.type === 'image'
  const multiText = !single && selection.type === 'selection' && Boolean(selection.text)
  const shadow = selection.shadow ?? { color: 'rgba(0,0,0,0.35)', blur: 0, offsetX: 0, offsetY: 0 }

  const cropInsets = isImage
    ? {
        left: selection.naturalWidth
          ? selection.cropX / selection.naturalWidth
          : 0,
        top: selection.naturalHeight
          ? selection.cropY / selection.naturalHeight
          : 0,
        right: selection.naturalWidth
          ? Math.max(
              0,
              (selection.naturalWidth - selection.cropX - selection.cropWidth) /
                selection.naturalWidth,
            )
          : 0,
        bottom: selection.naturalHeight
          ? Math.max(
              0,
              (selection.naturalHeight - selection.cropY - selection.cropHeight) /
                selection.naturalHeight,
            )
          : 0,
      }
    : { left: 0, top: 0, right: 0, bottom: 0 }

  return (
    <section className="inspector">
      <h2>{single ? labelFor(selection.type) : `${selection.count} selected`}</h2>
      {!single ? (
        <div className="magic-write">
          <span className="magic-write-label">Multi-edit</span>
          <label>
            Shared text
            <textarea
              rows={2}
              placeholder="Set the same copy on every selected text layer"
              onChange={(e) => {
                if (e.target.value) patchActive({ text: e.target.value })
              }}
            />
          </label>
          {multiText ? (
            <p className="muted" style={{ fontSize: '0.72rem', margin: '0 0 0.55rem' }}>
              Typing updates all selected text layers together.
            </p>
          ) : null}
        </div>
      ) : null}
      <label>
        Role
        <select
          value={selection.role}
          onChange={(e) => patchActive({ role: e.target.value as LayerRole })}
        >
          {ROLE_OPTIONS.map((role) => (
            <option key={role.id} value={role.id}>
              {role.label}
            </option>
          ))}
        </select>
      </label>

      {single ? (
        <div className="transform-grid">
          <label>
            X
            <input
              type="number"
              value={selection.left}
              onChange={(e) => setObjectTransform({ left: Number(e.target.value) })}
            />
          </label>
          <label>
            Y
            <input
              type="number"
              value={selection.top}
              onChange={(e) => setObjectTransform({ top: Number(e.target.value) })}
            />
          </label>
          <label>
            W
            <input
              type="number"
              value={selection.width}
              onChange={(e) => setObjectTransform({ width: Number(e.target.value) })}
            />
          </label>
          <label>
            H
            <input
              type="number"
              value={selection.height}
              onChange={(e) => setObjectTransform({ height: Number(e.target.value) })}
            />
          </label>
          <label>
            °
            <input
              type="number"
              value={selection.angle}
              onChange={(e) => setObjectTransform({ angle: Number(e.target.value) })}
            />
          </label>
        </div>
      ) : null}

      {isText && (
        <>
          <label>
            Text
            <textarea
              rows={3}
              value={selection.text}
              onChange={(e) => patchActive({ text: e.target.value })}
            />
          </label>
          <div className="magic-write">
            <span className="magic-write-label">Magic Write</span>
            <div className="magic-write-row">
              {WRITE_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="magic-write-btn"
                  onClick={() =>
                    patchActive({ text: rewriteCopy(selection.text, action.id) })
                  }
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
          <div className="text-style-presets" role="group" aria-label="Text styles">
            {TEXT_STYLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="text-style-preset"
                onClick={() => applyTextStylePreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="text-format-row" role="group" aria-label="Text format">
            <button
              type="button"
              className={
                Number(selection.fontWeight) >= 600 || selection.fontWeight === 'bold'
                  ? 'is-active'
                  : undefined
              }
              aria-pressed={
                Number(selection.fontWeight) >= 600 || selection.fontWeight === 'bold'
              }
              onClick={() =>
                patchActive({
                  fontWeight:
                    Number(selection.fontWeight) >= 600 || selection.fontWeight === 'bold'
                      ? 400
                      : 700,
                })
              }
            >
              B
            </button>
            <button
              type="button"
              className={selection.fontStyle === 'italic' ? 'is-active' : undefined}
              aria-pressed={selection.fontStyle === 'italic'}
              onClick={() =>
                patchActive({
                  fontStyle: selection.fontStyle === 'italic' ? 'normal' : 'italic',
                })
              }
            >
              I
            </button>
            <button
              type="button"
              className={selection.underline ? 'is-active' : undefined}
              aria-pressed={selection.underline}
              onClick={() => patchActive({ underline: !selection.underline })}
            >
              U
            </button>
          </div>
          <label>
            Size
            <input
              type="number"
              min={8}
              max={400}
              value={Math.round(selection.fontSize)}
              onChange={(e) => patchActive({ fontSize: Number(e.target.value) })}
            />
          </label>
          <label>
            Box width
            <input
              type="number"
              min={40}
              max={4000}
              value={Math.round(selection.boxWidth || selection.width)}
              onChange={(e) => patchActive({ boxWidth: Number(e.target.value) })}
            />
          </label>
          <label>
            Line height
            <input
              type="number"
              min={0.8}
              max={3}
              step={0.05}
              value={Number(selection.lineHeight.toFixed(2))}
              onChange={(e) => patchActive({ lineHeight: Number(e.target.value) })}
            />
          </label>
          <label>
            Letter spacing
            <input
              type="number"
              min={-200}
              max={800}
              step={10}
              value={Math.round(selection.charSpacing)}
              onChange={(e) => patchActive({ charSpacing: Number(e.target.value) })}
            />
          </label>
          <label>
            Font
            <select
              value={matchFontChoice(selection.fontFamily)}
              onChange={(e) => patchActive({ fontFamily: e.target.value })}
            >
              {FONT_CHOICES.map((font) => (
                <option key={font} value={font}>
                  {fontLabel(font)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Align
            <select
              value={selection.textAlign}
              onChange={(e) =>
                patchActive({
                  textAlign: e.target.value as 'left' | 'center' | 'right',
                })
              }
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
        </>
      )}
      {single && selection.type !== 'image' && selection.type !== 'group' && (
        <label>
          Fill
          <input
            type="color"
            value={toHex(selection.fill)}
            onChange={(e) => patchActive({ fill: e.target.value })}
          />
        </label>
      )}
      {isImage ? (
        <div className="effects-block">
          <span className="magic-write-label">Image</span>
          {selection.missingAsset ? (
            <p className="muted" style={{ fontSize: '0.72rem', margin: '0 0 0.55rem' }}>
              Missing asset — relink a file to restore media. Crop settings are preserved.
            </p>
          ) : (
            <p className="muted" style={{ fontSize: '0.72rem', margin: '0 0 0.55rem' }}>
              {Math.round(selection.naturalWidth)}×{Math.round(selection.naturalHeight)}px source
              {selection.assetId ? ' · stored locally' : ''}
            </p>
          )}
          <div className="inspector-grid-2">
            <label>
              Frame W
              <input
                type="number"
                min={8}
                value={Math.round(selection.frameWidth || selection.width)}
                onChange={(e) =>
                  setActiveImageFrameSize(
                    Number(e.target.value),
                    selection.frameHeight || selection.height,
                  )
                }
              />
            </label>
            <label>
              Frame H
              <input
                type="number"
                min={8}
                value={Math.round(selection.frameHeight || selection.height)}
                onChange={(e) =>
                  setActiveImageFrameSize(
                    selection.frameWidth || selection.width,
                    Number(e.target.value),
                  )
                }
              />
            </label>
          </div>
          <div className="crop-pan-row" role="group" aria-label="Pan crop">
            <span className="magic-write-label">Focal pan</span>
            <button type="button" onClick={() => panActiveImageCrop(0, -0.04)}>
              ↑
            </button>
            <div className="crop-pan-mid">
              <button type="button" onClick={() => panActiveImageCrop(-0.04, 0)}>
                ←
              </button>
              <button type="button" onClick={() => panActiveImageCrop(0.04, 0)}>
                →
              </button>
            </div>
            <button type="button" onClick={() => panActiveImageCrop(0, 0.04)}>
              ↓
            </button>
          </div>
          <label>
            Fit
            <select
              value={selection.imageFit}
              onChange={(e) => setActiveImageFit(e.target.value as ImageFit)}
            >
              <option value="contain">Contain</option>
              <option value="cover">Cover</option>
              <option value="stretch">Stretch</option>
            </select>
          </label>
          <label>
            Crop top
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={cropInsets.top}
              onChange={(e) =>
                setActiveImageCropInsets({
                  ...cropInsets,
                  top: Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            Crop bottom
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={cropInsets.bottom}
              onChange={(e) =>
                setActiveImageCropInsets({
                  ...cropInsets,
                  bottom: Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            Crop left
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={cropInsets.left}
              onChange={(e) =>
                setActiveImageCropInsets({
                  ...cropInsets,
                  left: Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            Crop right
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={cropInsets.right}
              onChange={(e) =>
                setActiveImageCropInsets({
                  ...cropInsets,
                  right: Number(e.target.value),
                })
              }
            />
          </label>
          <div className="magic-write-row">
            <button type="button" className="magic-write-btn" onClick={() => resetActiveImageCrop()}>
              Reset crop
            </button>
            <button
              type="button"
              className="magic-write-btn"
              onClick={() => relinkInputRef.current?.click()}
            >
              {selection.missingAsset ? 'Relink image' : 'Replace image'}
            </button>
          </div>
          <input
            ref={relinkInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void relinkActiveImageFromFile(file)
              e.target.value = ''
            }}
          />
        </div>
      ) : null}
      <label>
        Opacity
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={selection.opacity}
          onChange={(e) => patchActive({ opacity: Number(e.target.value) })}
        />
      </label>

      <div className="effects-block">
        <span className="magic-write-label">Layer style</span>
        <label>
          Blend
          <select
            value={selection.blendMode}
            onChange={(e) => applyBlendMode(e.target.value as BlendMode)}
          >
            {BLENDS.map((mode) => (
              <option key={mode} value={mode}>
                {mode === 'source-over' ? 'Normal' : mode}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stroke
          <span className="stroke-row">
            <input
              type="color"
              value={toHex(selection.stroke)}
              onChange={(e) => applyStroke(e.target.value, Math.max(selection.strokeWidth, 1))}
            />
            <input
              type="number"
              min={0}
              max={40}
              value={selection.strokeWidth}
              onChange={(e) => applyStroke(selection.stroke, Number(e.target.value))}
            />
          </span>
        </label>
        <label>
          Shadow blur
          <input
            type="range"
            min={0}
            max={80}
            value={shadow.blur}
            onChange={(e) =>
              applyShadow({
                ...shadow,
                blur: Number(e.target.value),
                offsetY: shadow.offsetY || 10,
              })
            }
          />
        </label>
        <div className="magic-write-row">
          <button
            type="button"
            className="magic-write-btn"
            onClick={() =>
              applyShadow({ color: 'rgba(0,0,0,0.4)', blur: 28, offsetX: 0, offsetY: 14 })
            }
          >
            Soft shadow
          </button>
          <button type="button" className="magic-write-btn" onClick={() => applyShadow(null)}>
            Clear
          </button>
        </div>
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={selection.locked}
          onChange={(e) => patchActive({ locked: e.target.checked })}
        />
        Lock position
      </label>
      <ThemePanel />
    </section>
  )
}

function ThemePanel() {
  return (
    <div className="theme-panel">
      <span className="magic-write-label">Restyle canvas</span>
      <div className="magic-write-row">
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className="magic-write-btn"
            onClick={() => void applyDocumentTheme(theme.id)}
          >
            {theme.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function labelFor(type: string) {
  if (type === 'circle') return 'Circle'
  if (type === 'ellipse') return 'Ellipse'
  if (type === 'rect') return 'Rectangle'
  if (type === 'text') return 'Text'
  if (type === 'image') return 'Image'
  if (type === 'group') return 'Group'
  return 'Object'
}

function toHex(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#111827'
}
