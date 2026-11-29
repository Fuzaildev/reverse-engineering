export { parseTabularText, parseDelimitedLine, type BulkTable } from './dataImport'
export {
  collectBulkFieldTargets,
  autoMapColumns,
  mappingCoverage,
  type BulkFieldTarget,
  type BulkColumnMapping,
  type BulkFieldKind,
} from './fieldMapping'
export { validateBulkRows, type RowIssue, type RowValidationResult } from './rowValidation'
export {
  cloneMasterDesign,
  applyRowToDesign,
  generateVariantsForRow,
  generateBatchVariants,
  type GeneratedVariant,
  type GenerateRowOptions,
} from './generateVariants'
export {
  buildBatchQaReport,
  failedRowIndexes,
  type BatchQaReport,
  type VariantBatchEntry,
} from './batchReport'
