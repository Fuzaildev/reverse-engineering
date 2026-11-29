import { analyzeDesignQa, type DesignQaReport } from '../designQa'
import type { GeneratedVariant } from './generateVariants'

export interface VariantBatchEntry {
  rowIndex: number
  presetId: string
  designId: string
  name: string
  qa: DesignQaReport
  reflowWarnings: string[]
  failed: boolean
}

export interface BatchQaReport {
  createdAt: number
  total: number
  failed: number
  passed: number
  entries: VariantBatchEntry[]
}

export function buildBatchQaReport(
  variants: GeneratedVariant[],
): BatchQaReport {
  const entries: VariantBatchEntry[] = variants.map((variant) => {
    const qa = analyzeDesignQa(variant.document)
    const failed = qa.errorCount > 0
    return {
      rowIndex: variant.rowIndex,
      presetId: variant.presetId,
      designId: variant.document.id,
      name: variant.document.name,
      qa,
      reflowWarnings: variant.warnings,
      failed,
    }
  })

  const failed = entries.filter((entry) => entry.failed).length
  return {
    createdAt: Date.now(),
    total: entries.length,
    failed,
    passed: entries.length - failed,
    entries,
  }
}

export function failedRowIndexes(report: BatchQaReport): number[] {
  return [
    ...new Set(
      report.entries.filter((entry) => entry.failed).map((entry) => entry.rowIndex),
    ),
  ].sort((a, b) => a - b)
}
