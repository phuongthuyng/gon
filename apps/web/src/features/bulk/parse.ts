export type BulkRow = { url: string; title?: string; alias?: string }

const HEADERS: Record<keyof BulkRow, RegExp> = {
  url: /^(url|link|links|đường dẫn|duong dan|destination|long ?url)$/i,
  title: /^(title|name|tiêu đề|tieu de|tên|ten)$/i,
  alias: /^(alias|code|slug|mã|ma|tên rút gọn)$/i,
}

const cell = (v: unknown) => (v == null ? '' : String(v).trim())

/**
 * Turns a sheet (rows of cells) into link rows. A header row naming the columns is optional:
 * without one, column 1 is the URL, column 2 the title, column 3 the alias. Blank rows are skipped.
 */
export function rowsFromTable(table: unknown[][]): BulkRow[] {
  if (!table.length) return []
  const first = table[0].map(cell)
  const idx = { url: -1, title: -1, alias: -1 }
  for (const k of Object.keys(HEADERS) as (keyof BulkRow)[]) idx[k] = first.findIndex((h) => HEADERS[k].test(h))
  const hasHeader = idx.url >= 0
  if (!hasHeader) Object.assign(idx, { url: 0, title: 1, alias: 2 })
  return table
    .slice(hasHeader ? 1 : 0)
    .map((r) => ({ url: cell(r[idx.url]), title: idx.title >= 0 ? cell(r[idx.title]) || undefined : undefined, alias: idx.alias >= 0 ? cell(r[idx.alias]) || undefined : undefined }))
    .filter((r) => r.url)
}

/** Reads .csv, .txt (one URL per line), .xlsx files. */
export async function readFile(file: File): Promise<BulkRow[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser')
    return rowsFromTable((await readSheet(file)) as unknown[][])
  }
  const text = await file.text()
  const Papa = (await import('papaparse')).default
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: true })
  return rowsFromTable(parsed.data)
}

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** CSV with a BOM so Excel opens Vietnamese text correctly. */
export function toCsv(header: string[], rows: string[][]): string {
  return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
