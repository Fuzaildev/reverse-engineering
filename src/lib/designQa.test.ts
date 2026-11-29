import { describe, expect, it } from 'vitest'
import { DEFAULT_BRAND } from './brandKit'
import {
  analyzeDesignQa,
  applyQaFix,
  createBrokenQaFixture,
  wcagContrastRatio,
} from './designQa'

describe('Design QA Engine', () => {
  it('computes WCAG contrast without rounding a fail up to a pass', () => {
    const ratio = wcagContrastRatio('#777777', '#ffffff')
    expect(ratio).toBeLessThan(4.5)
    expect(ratio).toBeGreaterThan(3)
  })

  it('detects known broken-fixture issues with stable rule ids', () => {
    const report = analyzeDesignQa(createBrokenQaFixture(), {
      brandKit: DEFAULT_BRAND,
    })
    const ruleIds = new Set(report.issues.map((issue) => issue.ruleId))
    expect(ruleIds.has('geometry.off-canvas')).toBe(true)
    expect(ruleIds.has('text.too-small')).toBe(true)
    expect(ruleIds.has('contrast.wcag-aa')).toBe(true)
    expect(ruleIds.has('images.missing-asset')).toBe(true)
    expect(ruleIds.has('images.stretch')).toBe(true)
    expect(ruleIds.has('images.low-resolution')).toBe(true)
    expect(ruleIds.has('content.missing-cta')).toBe(true)
    expect(report.errorCount).toBeGreaterThan(0)
  })

  it('respects ignored findings', () => {
    const fixture = createBrokenQaFixture()
    const first = analyzeDesignQa(fixture)
    const offCanvas = first.issues.find((issue) => issue.ruleId === 'geometry.off-canvas')
    expect(offCanvas).toBeTruthy()
    const second = analyzeDesignQa(fixture, {
      ignoredIssueIds: new Set([offCanvas!.id]),
    })
    expect(second.issues.find((issue) => issue.id === offCanvas!.id)?.status).toBe('ignored')
    expect(second.errorCount).toBeLessThan(first.errorCount)
  })

  it('applies reversible one-click fixes for off-canvas and contrast', () => {
    const fixture = createBrokenQaFixture()
    const report = analyzeDesignQa(fixture)
    const offCanvas = report.issues.find((issue) => issue.ruleId === 'geometry.off-canvas')!
    const moved = applyQaFix(fixture, offCanvas)
    expect(moved).not.toBeNull()
    const afterMove = analyzeDesignQa(moved!)
    expect(afterMove.issues.some((issue) => issue.ruleId === 'geometry.off-canvas')).toBe(false)

    const contrast = afterMove.issues.find(
      (issue) => issue.ruleId === 'contrast.wcag-aa' && issue.nodeIds.includes('tiny-text'),
    )
    expect(contrast).toBeTruthy()
    const fixed = applyQaFix(moved!, contrast!)
    expect(fixed).not.toBeNull()
    const afterContrast = analyzeDesignQa(fixed!)
    expect(
      afterContrast.issues.some(
        (issue) => issue.ruleId === 'contrast.wcag-aa' && issue.nodeIds.includes('tiny-text'),
      ),
    ).toBe(false)
  })

  it('does not claim WCAG contrast when text sits on an image without a backing shape', () => {
    const fixture = createBrokenQaFixture()
    fixture.objects.push({
      id: 'photo',
      type: 'image',
      left: 200,
      top: 200,
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      flipY: false,
      angle: 0,
      assetId: 'x',
      naturalWidth: 800,
      naturalHeight: 800,
      width: 400,
      height: 400,
      fit: 'contain',
      crop: { x: 0, y: 0, width: 800, height: 800 },
    })
    // Place tiny text over the image centre
    const tiny = fixture.objects.find((obj) => obj.id === 'tiny-text')
    if (tiny && tiny.type === 'text') {
      tiny.left = 200
      tiny.top = 200
      tiny.fill = '#111111'
    }
    const report = analyzeDesignQa(fixture)
    expect(report.issues.some((issue) => issue.ruleId === 'contrast.complex-background')).toBe(true)
  })
})
