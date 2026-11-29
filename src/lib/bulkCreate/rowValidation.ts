import type { BulkFieldTarget, BulkColumnMapping } from './fieldMapping'

export interface RowIssue {
  rowIndex: number
  fieldKey: string
  severity: 'error' | 'warning'
  message: string
}

export interface RowValidationResult {
  ok: boolean
  issues: RowIssue[]
}

function looksLikeImageRef(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('data:image/')) return true
  if (/^https?:\/\//i.test(trimmed)) return true
  if (/^blob:/i.test(trimmed)) return true
  return /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(trimmed)
}

export function validateBulkRows(
  rows: Record<string, string>[],
  targets: BulkFieldTarget[],
  mapping: BulkColumnMapping,
): RowValidationResult {
  const issues: RowIssue[] = []

  rows.forEach((row, rowIndex) => {
    for (const target of targets) {
      const column = mapping[target.key]
      if (!column) continue
      const value = (row[column] ?? '').trim()
      if (!value) {
        if (target.kind === 'text' && (target.role === 'headline' || target.role === 'cta')) {
          issues.push({
            rowIndex,
            fieldKey: target.key,
            severity: 'warning',
            message: `Empty ${target.role} may weaken the layout`,
          })
        }
        continue
      }
      if (target.kind === 'image' && !looksLikeImageRef(value)) {
        issues.push({
          rowIndex,
          fieldKey: target.key,
          severity: 'warning',
          message: `Image value does not look like a URL or data URI`,
        })
      }
      if (target.kind === 'text' && value.length > 280 && target.role === 'headline') {
        issues.push({
          rowIndex,
          fieldKey: target.key,
          severity: 'warning',
          message: `Headline is very long (${value.length} chars)`,
        })
      }
    }
  })

  return {
    ok: !issues.some((issue) => issue.severity === 'error'),
    issues,
  }
}
