import ExcelJS from 'exceljs'

function cssVarToArgb(varName: string, fallbackArgb: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  if (!raw) return fallbackArgb
  const probe = document.createElement('div')
  probe.style.color = raw
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  document.body.removeChild(probe)
  const match = resolved.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return fallbackArgb
  const toHex = (n: string) => Number(n).toString(16).padStart(2, '0').toUpperCase()
  return `FF${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`
}

export interface XlsxMetaRow { label: string; value: string }
export interface XlsxColumn { key: string; label: string; numFmt?: string }

export interface TrxPreviewXlsxInput {
  title: string
  fileName: string
  meta: XlsxMetaRow[]
  attrs: XlsxMetaRow[]
  columns: XlsxColumn[]
  rows: Record<string, string | number>[]
  totalLabel?: string
  totalKey?: string
  totalValue?: number
}

export async function downloadTrxPreviewXlsx(input: TrxPreviewXlsxInput) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(input.title.slice(0, 31) || 'Sheet1')

  const titleRow = sheet.addRow([input.title])
  titleRow.font = { bold: true, size: 14 }
  for (const m of input.meta) sheet.addRow([m.label, m.value])
  if (input.attrs.length > 0) {
    sheet.addRow([])
    for (const a of input.attrs) sheet.addRow([a.label, a.value])
  }
  sheet.addRow([])

  const headerRow = sheet.addRow(input.columns.map(c => c.label))
  const headerBg = cssVarToArgb('--primary', 'FF3B3B5C')
  const headerFg = cssVarToArgb('--primary-foreground', 'FFFFFFFF')
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: headerFg } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerBg } }
  })

  for (const row of input.rows) sheet.addRow(input.columns.map(c => row[c.key] ?? ''))

  if (input.totalKey != null && input.totalValue != null) {
    const totalRow = sheet.addRow(input.columns.map((c, i) =>
      c.key === input.totalKey ? input.totalValue : i === 0 ? input.totalLabel ?? '' : ''
    ))
    totalRow.eachCell(cell => { cell.font = { bold: true }; cell.border = { top: { style: 'thin' } } })
  }

  input.columns.forEach((col, i) => {
    const column = sheet.getColumn(i + 1)
    column.width = 22
    if (col.numFmt) column.numFmt = col.numFmt
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = input.fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
