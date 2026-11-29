export interface BulkTable {
  headers: string[]
  rows: Record<string, string>[]
  delimiter: ',' | '\t'
  warnings: string[]
}

function detectDelimiter(sample: string): ',' | '\t' {
  const firstLine = sample.split(/\r?\n/).find((line) => line.trim().length > 0) ?? ''
  const tabs = (firstLine.match(/\t/g) ?? []).length
  const commas = (firstLine.match(/,/g) ?? []).length
  return tabs > commas ? '\t' : ','
}

/** Parse a CSV/TSV line respecting simple quoted fields. */
export function parseDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  cells.push(current.trim())
  return cells
}

/**
 * Parse pasted or uploaded CSV/TSV into a typed table.
 * First non-empty line is treated as the header row.
 */
export function parseTabularText(raw: string): BulkTable {
  const warnings: string[] = []
  const text = raw.replace(/^\uFEFF/, '').trim()
  if (!text) {
    return { headers: [], rows: [], delimiter: ',', warnings: ['Paste is empty'] }
  }

  const delimiter = detectDelimiter(text)
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0)

  if (lines.length < 2) {
    return {
      headers: [],
      rows: [],
      delimiter,
      warnings: ['Need a header row plus at least one data row'],
    }
  }

  const headers = parseDelimitedLine(lines[0]!, delimiter).map((header, index) => {
    const cleaned = header.trim()
    return cleaned || `column_${index + 1}`
  })

  const seen = new Set<string>()
  const uniqueHeaders = headers.map((header) => {
    let next = header
    let n = 2
    while (seen.has(next.toLowerCase())) {
      next = `${header}_${n}`
      n += 1
    }
    seen.add(next.toLowerCase())
    return next
  })

  if (uniqueHeaders.some((header, index) => header !== headers[index])) {
    warnings.push('Duplicate headers were renamed to stay unique')
  }

  const rows: Record<string, string>[] = []
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseDelimitedLine(lines[i]!, delimiter)
    if (cells.every((cell) => !cell)) continue
    if (cells.length !== uniqueHeaders.length) {
      warnings.push(`Row ${i} has ${cells.length} cells; expected ${uniqueHeaders.length}`)
    }
    const row: Record<string, string> = {}
    uniqueHeaders.forEach((header, index) => {
      row[header] = cells[index] ?? ''
    })
    rows.push(row)
  }

  if (rows.length === 0) warnings.push('No data rows found')

  return { headers: uniqueHeaders, rows, delimiter, warnings }
}
