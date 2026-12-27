const PDFDocument = require('pdfkit')

const MARGIN = 48
const FOOTER_MARGIN = 58
const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

const COLORS = {
  ink: '#0f172a',
  muted: '#64748b',
  border: '#cbd5e1',
  soft: '#f1f5f9',
  softAlt: '#f8fafc',
  accent: '#2563eb',
  codeBg: '#f8fafc',
  codeInk: '#1e293b',
}

const METHOD_COLORS = {
  get: '#16a34a',
  post: '#2563eb',
  put: '#d97706',
  patch: '#7c3aed',
  delete: '#dc2626',
  head: '#0891b2',
  options: '#475569',
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\u2212/g, '-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/\t/g, '  ')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\x0a\x20-\x7e\xa0-\xff]/g, '')
}

function stripMarkdown(value) {
  return cleanText(value)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '- ')
    .trim()
}

function formatJson(value) {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function wrapCodeLines(text, maxChars = 88) {
  const output = []
  for (const rawLine of cleanText(text).split('\n')) {
    if (rawLine.length <= maxChars) {
      output.push(rawLine)
      continue
    }
    let remaining = rawLine
    let continuation = false
    while (remaining.length > maxChars) {
      let cut = maxChars
      const spaceIndex = remaining.lastIndexOf(' ', maxChars)
      if (spaceIndex > maxChars * 0.6) cut = spaceIndex + 1
      output.push(
        (continuation ? '    ' : '') +
          remaining.slice(0, cut).replace(/\s+$/, ''),
      )
      remaining = remaining.slice(cut)
      continuation = true
    }
    if (remaining.length > 0) {
      output.push((continuation ? '    ' : '') + remaining)
    }
  }
  return output.join('\n')
}

function refName(ref) {
  return String(ref).split('/').pop()
}

function resolveRef(spec, ref) {
  if (!ref || !ref.startsWith('#/')) return null
  return ref
    .slice(2)
    .split('/')
    .reduce(
      (current, part) =>
        current?.[part.replace(/~1/g, '/').replace(/~0/g, '~')],
      spec,
    )
}

function describeSchema(spec, schema, depth = 0) {
  if (!schema) return ''
  if (depth > 4) return '...'
  if (schema.$ref) return refName(schema.$ref)
  if (schema.allOf) {
    return schema.allOf
      .map((part) => describeSchema(spec, part, depth + 1))
      .filter(Boolean)
      .join(' & ')
  }
  if (schema.oneOf) {
    return schema.oneOf
      .map((part) => describeSchema(spec, part, depth + 1))
      .filter(Boolean)
      .join(' | ')
  }
  if (schema.anyOf) {
    return schema.anyOf
      .map((part) => describeSchema(spec, part, depth + 1))
      .filter(Boolean)
      .join(' | ')
  }

  let base
  if (schema.enum && !schema.type) {
    base = `enum(${schema.enum.join(', ')})`
  } else {
    const type = schema.type || (schema.properties ? 'object' : 'any')
    if (type === 'array') {
      base = `array<${describeSchema(spec, schema.items, depth + 1) || 'any'}>`
    } else if (type === 'object' && schema.properties && depth === 0) {
      base = `object { ${Object.keys(schema.properties).join(', ')} }`
    } else if (type === 'object' && schema.properties) {
      base = 'object'
    } else {
      base = type
    }
  }
  if (schema.format) base += ` (${schema.format})`
  if (schema.nullable) base += ' | null'
  return base
}

function schemaExtras(schema) {
  const extras = []
  if (schema?.default !== undefined) {
    extras.push(`default: ${JSON.stringify(schema.default)}`)
  }
  if (schema?.enum) extras.push(`enum: ${schema.enum.join(', ')}`)
  if (schema?.minimum !== undefined) extras.push(`min: ${schema.minimum}`)
  if (schema?.maximum !== undefined) extras.push(`max: ${schema.maximum}`)
  return extras
}

function describeCell(description, schema) {
  const desc = stripMarkdown(description || '')
  const extras = schemaExtras(schema)
  if (!extras.length) return desc || '-'
  const extraText = extras.join('; ')
  return desc ? `${desc} (${extraText})` : extraText
}

function getExample(media) {
  if (!media) return undefined
  if (media.example !== undefined) return media.example
  if (media.examples && typeof media.examples === 'object') {
    const first = Object.values(media.examples)[0]
    if (first && typeof first === 'object' && 'value' in first) return first.value
    if (first !== undefined) return first
  }
  return undefined
}

function collectSchemaProperties(spec, schema) {
  const properties = []
  const required = new Set()
  const seenNames = new Set()
  const seenRefs = new Set()

  function visit(node, depth) {
    if (!node || depth > 8) return
    if (node.$ref) {
      if (seenRefs.has(node.$ref)) return
      seenRefs.add(node.$ref)
      visit(resolveRef(spec, node.$ref), depth + 1)
      return
    }
    if (Array.isArray(node.allOf)) {
      node.allOf.forEach((part) => visit(part, depth + 1))
    }
    if (Array.isArray(node.required)) {
      node.required.forEach((name) => required.add(name))
    }
    if (node.properties) {
      for (const [name, prop] of Object.entries(node.properties)) {
        if (!seenNames.has(name)) {
          seenNames.add(name)
          properties.push([name, prop])
        }
      }
    }
  }

  visit(schema, 0)
  return { properties, required }
}

function collectOperations(spec) {
  const operations = []
  for (const [path, pathItem] of Object.entries(spec.paths || {})) {
    if (!pathItem || typeof pathItem !== 'object') continue
    for (const method of METHODS) {
      const operation = pathItem[method]
      if (!operation || typeof operation !== 'object') continue
      operations.push({
        path,
        method,
        operation,
        pathItem,
        tag: operation.tags?.[0] || 'Lainnya',
      })
    }
  }
  return operations
}

function contentWidth(doc) {
  return doc.page.width - MARGIN * 2
}

function contentBottom(doc) {
  return doc.page.height - doc.page.margins.bottom
}

function ensureSpace(doc, needed) {
  if (doc.y + needed > contentBottom(doc)) {
    doc.addPage()
    doc.x = MARGIN
  }
}

function addParagraph(doc, text, options = {}) {
  const cleaned = cleanText(text)
  if (!cleaned.trim()) return
  const width = options.width || contentWidth(doc)
  const x = options.x ?? MARGIN
  const size = options.size || 9
  const font = options.font || 'Helvetica'
  const lineGap = options.lineGap ?? 1.5
  doc.font(font).fontSize(size)
  const height = doc.heightOfString(cleaned, { width, lineGap })
  ensureSpace(doc, height + 2)
  doc.fillColor(options.color || COLORS.ink)
  const y = doc.y
  doc.text(cleaned, x, y, { width, lineGap })
  doc.y = y + height + (options.after ?? 4)
  doc.x = MARGIN
}

function addLabel(doc, text) {
  ensureSpace(doc, 24)
  const y = doc.y
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.accent)
    .text(cleanText(text).toUpperCase(), MARGIN, y)
  doc.y = y + 12
  doc.x = MARGIN
}

function addCodeBlock(doc, rawText, options = {}) {
  const text = wrapCodeLines(rawText, 88)
  if (!text.trim()) return
  const width = contentWidth(doc)
  const size = 7.4
  const pad = 8
  const lineGap = 1.4
  const usableWidth = width - pad * 2
  const lines = text.split('\n')
  let index = 0

  while (index < lines.length) {
    if (doc.y + pad * 2 + 12 > contentBottom(doc)) doc.addPage()
    const maxHeight = contentBottom(doc) - doc.y - pad * 2
    let take = 0
    while (index + take < lines.length) {
      const candidate = lines.slice(index, index + take + 1).join('\n')
      doc.font('Courier').fontSize(size)
      const candidateHeight = doc.heightOfString(candidate, {
        width: usableWidth,
        lineGap,
      })
      if (candidateHeight > maxHeight && take > 0) break
      take += 1
    }
    if (take === 0) take = 1
    const slice = lines.slice(index, index + take).join('\n')
    doc.font('Courier').fontSize(size)
    const textHeight = doc.heightOfString(slice, {
      width: usableWidth,
      lineGap,
    })
    const blockHeight = textHeight + pad * 2
    const y = doc.y
    doc
      .roundedRect(MARGIN, y, width, blockHeight, 4)
      .fillAndStroke(COLORS.codeBg, COLORS.border)
    doc
      .font('Courier')
      .fontSize(size)
      .fillColor(COLORS.codeInk)
      .text(slice, MARGIN + pad, y + pad, { width: usableWidth, lineGap })
    doc.y = y + blockHeight + (options.after ?? 6)
    doc.x = MARGIN
    index += take
    if (index < lines.length) doc.addPage()
  }
}

function addTable(doc, columns, rows) {
  if (!rows.length) return
  const width = contentWidth(doc)
  const headerHeight = 20
  const padX = 5
  const padY = 5
  const fontSize = 8.2
  const lineGap = 1

  function drawHeader() {
    ensureSpace(doc, headerHeight + 24)
    const y = doc.y
    doc.rect(MARGIN, y, width, headerHeight).fill(COLORS.soft)
    let x = MARGIN
    doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.ink)
    for (const column of columns) {
      doc.text(cleanText(column.label), x + padX, y + 6, {
        width: column.width - padX * 2,
        lineBreak: false,
      })
      x += column.width
    }
    doc
      .moveTo(MARGIN, y + headerHeight)
      .lineTo(MARGIN + width, y + headerHeight)
      .lineWidth(0.6)
      .strokeColor(COLORS.border)
      .stroke()
    doc.y = y + headerHeight
    doc.x = MARGIN
  }

  drawHeader()

  rows.forEach((row, rowIndex) => {
    const heights = columns.map((column, columnIndex) => {
      const value = cleanText(row[columnIndex] ?? '-')
      doc
        .font(column.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
      return doc.heightOfString(value, {
        width: column.width - padX * 2,
        lineGap,
      })
    })
    const rowHeight = Math.max(19, Math.max(...heights) + padY * 2)

    if (doc.y + rowHeight > contentBottom(doc)) {
      doc.addPage()
      drawHeader()
    }

    const y = doc.y
    if (rowIndex % 2 === 1) {
      doc.rect(MARGIN, y, width, rowHeight).fill(COLORS.softAlt)
    }
    doc
      .moveTo(MARGIN, y + rowHeight)
      .lineTo(MARGIN + width, y + rowHeight)
      .lineWidth(0.4)
      .strokeColor(COLORS.border)
      .stroke()

    let x = MARGIN
    columns.forEach((column, columnIndex) => {
      const value = cleanText(row[columnIndex] ?? '-')
      doc
        .font(column.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(fontSize)
        .fillColor(COLORS.ink)
        .text(value, x + padX, y + padY, {
          width: column.width - padX * 2,
          lineGap,
        })
      x += column.width
    })
    doc.y = y + rowHeight
    doc.x = MARGIN
  })

  doc.y += 8
  doc.x = MARGIN
}

function statusColor(status) {
  const value = String(status)
  if (value.startsWith('2')) return '#16a34a'
  if (value.startsWith('3')) return '#2563eb'
  if (value.startsWith('4')) return '#d97706'
  if (value.startsWith('5')) return '#dc2626'
  return '#475569'
}

function addPageTitle(doc, title, subtitle) {
  ensureSpace(doc, 60)
  const y = doc.y
  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor(COLORS.ink)
    .text(cleanText(title), MARGIN, y, { width: contentWidth(doc) })
  doc.y = doc.y + 4
  if (subtitle) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLORS.muted)
      .text(cleanText(subtitle), MARGIN, doc.y, {
        width: contentWidth(doc),
        lineGap: 1.5,
      })
    doc.y += 6
  }
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + contentWidth(doc), doc.y)
    .lineWidth(1)
    .strokeColor(COLORS.accent)
    .stroke()
  doc.y += 16
  doc.x = MARGIN
}

function addSectionHeader(doc, title, description) {
  const titleText = cleanText(title)
  const descText = description ? stripMarkdown(description) : ''
  const width = contentWidth(doc)
  doc.font('Helvetica-Bold').fontSize(15)
  const titleHeight = doc.heightOfString(titleText, { width: width - 28 })
  let descHeight = 0
  if (descText) {
    doc.font('Helvetica').fontSize(9)
    descHeight = doc.heightOfString(descText, {
      width: width - 28,
      lineGap: 1.5,
    })
  }
  const boxHeight = 14 + titleHeight + (descText ? 4 + descHeight : 0) + 14
  ensureSpace(doc, boxHeight + 18)
  const y = doc.y
  doc.roundedRect(MARGIN, y, width, boxHeight, 8).fill(COLORS.ink)
  doc.rect(MARGIN, y + 6, 4, boxHeight - 12).fill(COLORS.accent)
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#ffffff')
    .text(titleText, MARGIN + 14, y + 13, { width: width - 28 })
  if (descText) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#cbd5e1')
      .text(descText, MARGIN + 14, y + 13 + titleHeight + 4, {
        width: width - 28,
        lineGap: 1.5,
      })
  }
  doc.y = y + boxHeight + 18
  doc.x = MARGIN
}

function addOperationHeader(doc, method, path, summary) {
  const width = contentWidth(doc)
  const badgeWidth = 54
  const textX = MARGIN + 12 + badgeWidth + 10
  const textWidth = MARGIN + width - textX - 12
  const pathText = cleanText(path)
  const summaryText = summary ? stripMarkdown(summary) : ''

  doc.font('Helvetica-Bold').fontSize(11)
  const pathHeight = doc.heightOfString(pathText, { width: textWidth })
  let summaryHeight = 0
  if (summaryText) {
    doc.font('Helvetica').fontSize(8.5)
    summaryHeight = doc.heightOfString(summaryText, {
      width: textWidth,
      lineGap: 1,
    })
  }
  const bodyHeight = Math.max(20, pathHeight + (summaryText ? 4 + summaryHeight : 0))
  const cardHeight = 12 + bodyHeight + 12
  ensureSpace(doc, cardHeight + 12)

  const y = doc.y
  doc
    .roundedRect(MARGIN, y, width, cardHeight, 8)
    .fillAndStroke(COLORS.soft, COLORS.border)
  doc
    .roundedRect(MARGIN + 12, y + 12, badgeWidth, 18, 4)
    .fill(METHOD_COLORS[method] || COLORS.muted)
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor('#ffffff')
    .text(method.toUpperCase(), MARGIN + 12, y + 17, {
      width: badgeWidth,
      align: 'center',
      lineBreak: false,
    })
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.ink)
    .text(pathText, textX, y + 12, { width: textWidth, lineGap: 1 })
  if (summaryText) {
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(summaryText, textX, y + 12 + pathHeight + 4, {
        width: textWidth,
        lineGap: 1,
      })
  }
  doc.y = y + cardHeight + 12
  doc.x = MARGIN
}

function addResponse(doc, spec, status, response) {
  const badgeWidth = 42
  const description = stripMarkdown(response?.description || '-')
  const textX = MARGIN + badgeWidth + 10
  const textWidth = contentWidth(doc) - badgeWidth - 10
  doc.font('Helvetica-Bold').fontSize(9)
  const descriptionHeight = doc.heightOfString(description, {
    width: textWidth,
    lineGap: 1,
  })
  const rowHeight = Math.max(16, descriptionHeight)
  ensureSpace(doc, rowHeight + 8)

  const y = doc.y
  doc
    .roundedRect(MARGIN, y, badgeWidth, 16, 3)
    .fill(statusColor(status))
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor('#ffffff')
    .text(cleanText(status), MARGIN, y + 4, {
      width: badgeWidth,
      align: 'center',
      lineBreak: false,
    })
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(COLORS.ink)
    .text(description, textX, y + 1, { width: textWidth, lineGap: 1 })
  doc.y = y + rowHeight + 8
  doc.x = MARGIN

  const content = response?.content || {}
  for (const [contentType, media] of Object.entries(content)) {
    if (!media) continue
    const schemaLabel = describeSchema(spec, media?.schema)
    if (schemaLabel) {
      addParagraph(
        doc,
        `${contentType}${schemaLabel ? ` · Skema: ${schemaLabel}` : ''}`,
        { size: 8, color: COLORS.muted, after: 2 },
      )
    }
    const example = getExample(media)
    if (example !== undefined) {
      addCodeBlock(doc, formatJson(example), { after: 4 })
    }
  }
  doc.y += 4
  doc.x = MARGIN
}

function addRequestBody(doc, spec, requestBody) {
  let body = requestBody
  if (body?.$ref) body = resolveRef(spec, body.$ref) || body
  addLabel(doc, `Body Permintaan${body?.required ? ' (Wajib)' : ''}`)
  const entries = Object.entries(body?.content || {})
  if (!entries.length) {
    addParagraph(doc, describeSchema(spec, body) || '-', {
      size: 8.5,
      after: 4,
    })
    return
  }
  for (const [contentType, media] of entries) {
    if (!media) continue
    const schemaLabel = describeSchema(spec, media?.schema)
    addParagraph(
      doc,
      `${contentType}${schemaLabel ? ` · Skema: ${schemaLabel}` : ''}`,
      { size: 8.5, after: 3 },
    )
    const example = getExample(media)
    if (example !== undefined) {
      addParagraph(doc, 'Contoh permintaan:', {
        size: 7.5,
        color: COLORS.muted,
        after: 2,
      })
      addCodeBlock(doc, formatJson(example), { after: 4 })
    }
  }
}

function renderOperation(doc, spec, entry) {
  const { method, path, operation, pathItem } = entry
  addOperationHeader(doc, method, path, operation.summary)

  if (operation.operationId) {
    addParagraph(doc, `Operation ID: ${operation.operationId}`, {
      size: 7.5,
      font: 'Courier',
      color: COLORS.muted,
      after: 2,
    })
  }

  if (operation.description) {
    addParagraph(doc, stripMarkdown(operation.description), {
      size: 9,
      color: COLORS.ink,
      after: 4,
    })
  }

  const security = operation.security ?? spec.security
  if (Array.isArray(security) && security.length) {
    const names = security
      .flatMap((item) => Object.keys(item))
      .filter(Boolean)
    if (names.length) {
      addParagraph(doc, `Autentikasi: Bearer JWT (${names.join(', ')})`, {
        size: 8,
        color: COLORS.muted,
        after: 4,
      })
    }
  }

  const rawParameters = [
    ...(pathItem.parameters || []),
    ...(operation.parameters || []),
  ]
  const parameters = rawParameters
    .map((parameter) =>
      parameter?.$ref ? resolveRef(spec, parameter.$ref) : parameter,
    )
    .filter(Boolean)
  if (parameters.length) {
    addLabel(doc, 'Parameter')
    const width = contentWidth(doc)
    const columns = [
      { label: 'Nama', width: 122, bold: true },
      { label: 'Lokasi', width: 50 },
      { label: 'Tipe', width: 92 },
      { label: 'Wajib', width: 48 },
      { label: 'Deskripsi', width: width - 122 - 50 - 92 - 48 },
    ]
    const rows = parameters.map((parameter) => [
      parameter.name || '-',
      parameter.in || '-',
      describeSchema(spec, parameter.schema || {}) || '-',
      parameter.required ? 'Ya' : 'Tidak',
      describeCell(parameter.description, parameter.schema),
    ])
    addTable(doc, columns, rows)
  }

  if (operation.requestBody) {
    addRequestBody(doc, spec, operation.requestBody)
  }

  const responses = Object.entries(operation.responses || {})
  if (responses.length) {
    responses.sort(([a], [b]) => {
      if (a === 'default') return 1
      if (b === 'default') return -1
      return Number(a) - Number(b)
    })
    addLabel(doc, 'Respons')
    for (const [status, response] of responses) {
      addResponse(doc, spec, status, response)
    }
  }

  ensureSpace(doc, 18)
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + contentWidth(doc), doc.y)
    .lineWidth(0.5)
    .strokeColor(COLORS.border)
    .stroke()
  doc.y += 16
  doc.x = MARGIN
}

function addSchemaCard(doc, spec, name, schema) {
  ensureSpace(doc, 56)
  const width = contentWidth(doc)
  const y = doc.y
  const title = cleanText(name)
  doc.font('Helvetica-Bold').fontSize(11)
  const titleHeight = doc.heightOfString(title, { width })
  doc
    .roundedRect(MARGIN, y, width, 28 + titleHeight - 14, 6)
    .fillAndStroke(COLORS.soft, COLORS.border)
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.ink)
    .text(title, MARGIN + 12, y + 9, { width: width - 24 })
  const schemaLabel = describeSchema(spec, schema)
  if (schemaLabel && schemaLabel !== name) {
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(schemaLabel, MARGIN + 12, y + 9 + titleHeight + 2, {
        width: width - 24,
      })
  }
  doc.y = y + Math.max(28, 22 + titleHeight) + 8
  doc.x = MARGIN

  const { properties, required } = collectSchemaProperties(spec, schema)
  if (!properties.length) {
    addParagraph(doc, schemaLabel || '-', {
      size: 8.5,
      color: COLORS.muted,
      after: 4,
    })
  } else {
    const columns = [
      { label: 'Field', width: 118, bold: true },
      { label: 'Tipe', width: 128 },
      { label: 'Wajib', width: 44 },
      { label: 'Deskripsi', width: width - 118 - 128 - 44 },
    ]
    const rows = properties.map(([field, property]) => [
      field,
      describeSchema(spec, property) || '-',
      required.has(field) ? 'Ya' : 'Tidak',
      describeCell(property?.description, property),
    ])
    addTable(doc, columns, rows)
  }
  doc.y += 8
  doc.x = MARGIN
}

function formatGeneratedAt(date) {
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(date) + ' WIB'
    )
  } catch {
    return date.toISOString()
  }
}

function addCoverPage(doc, spec, stats) {
  const width = doc.page.width
  const content = contentWidth(doc)
  const generatedAt = formatGeneratedAt(stats.generatedAt)

  doc.rect(0, 0, width, 224).fill(COLORS.ink)
  doc.rect(0, 208, width, 16).fill(COLORS.accent)
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#93c5fd')
    .text('SPESIFIKASI API', MARGIN, 56, { width: content, lineBreak: false })
  const title = cleanText(spec.info?.title || 'API Specification')
  doc
    .font('Helvetica-Bold')
    .fontSize(title.length > 40 ? 23 : 28)
    .fillColor('#ffffff')
    .text(title, MARGIN, 80, { width: content, lineGap: 2 })

  const version = `v${spec.info?.version || '1.0.0'}`
  doc.font('Helvetica-Bold').fontSize(9)
  const pillWidth = doc.widthOfString(version) + 22
  doc.roundedRect(MARGIN, 150, pillWidth, 20, 10).fill(COLORS.accent)
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#ffffff')
    .text(version, MARGIN, 156, {
      width: pillWidth,
      align: 'center',
      lineBreak: false,
    })

  doc.y = 252
  doc.x = MARGIN
  const description = stripMarkdown(spec.info?.description || '')
  if (description) {
    addParagraph(doc, description, { size: 10, lineGap: 3, after: 0 })
  }

  const boxY = Math.min(doc.y + 18, doc.page.height - 330)
  const boxHeight = 108
  doc
    .roundedRect(MARGIN, boxY, content, boxHeight, 10)
    .fillAndStroke(COLORS.soft, COLORS.border)
  const columnWidth = content / 2
  const items = [
    ['Versi API', spec.info?.version || '-', 'Versi OpenAPI', spec.openapi || '-'],
    ['Jumlah Endpoint', String(stats.endpoints), 'Jumlah Skema', String(stats.schemas)],
    ['Dibuat', generatedAt, 'Jumlah Kelompok', String(stats.tags)],
  ]
  items.forEach((item, index) => {
    const rowY = boxY + 14 + index * 31
    for (let column = 0; column < 2; column += 1) {
      const x = MARGIN + 16 + column * columnWidth
      const label = index === 2 && column === 1 ? item[2] : item[column === 0 ? 0 : 2]
      const value = index === 2 && column === 1 ? item[3] : item[column === 0 ? 1 : 3]
      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor(COLORS.muted)
        .text(cleanText(label).toUpperCase(), x, rowY, {
          width: columnWidth - 24,
          lineBreak: false,
        })
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.ink)
        .text(cleanText(value), x, rowY + 11, {
          width: columnWidth - 24,
        })
    }
  })

  let serverY = boxY + boxHeight + 28
  const servers = Array.isArray(spec.servers) ? spec.servers : []
  if (servers.length) {
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLORS.accent)
      .text('BASE URL', MARGIN, serverY)
    serverY += 16
    for (const server of servers) {
      const label = server.description ? `${server.description}: ` : ''
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.ink)
        .text(cleanText(label), MARGIN, serverY, { continued: true })
      doc
        .font('Courier')
        .fontSize(8.5)
        .fillColor(COLORS.ink)
        .text(cleanText(server.url || '-'), { width: content })
      serverY = doc.y + 4
    }
  }
}

function addSummaryPage(doc, spec, operations) {
  addPageTitle(
    doc,
    'Ringkasan Endpoint',
    `${operations.length} endpoint dikelompokkan berdasarkan tag fungsional.`,
  )
  const width = contentWidth(doc)
  const columns = [
    { label: 'Metode', width: 58, bold: true },
    { label: 'Endpoint', width: 185 },
    { label: 'Ringkasan', width: width - 58 - 185 },
  ]
  const rows = operations.map(({ method, path, operation }) => [
    method.toUpperCase(),
    path,
    stripMarkdown(operation.summary || operation.description || '-'),
  ])
  addTable(doc, columns, rows)
}

function renderDocument(doc, spec, options) {
  const operations = collectOperations(spec)
  const stats = {
    endpoints: operations.length,
    schemas: Object.keys(spec.components?.schemas || {}).length,
    tags: new Set(operations.map((item) => item.tag)).size,
    generatedAt: options.generatedAt || new Date(),
  }

  addCoverPage(doc, spec, stats)
  doc.addPage()
  addSummaryPage(doc, spec, operations)
  doc.addPage()

  const tagOrder = []
  const seenTags = new Set()
  for (const tag of spec.tags || []) {
    if (!seenTags.has(tag.name)) {
      seenTags.add(tag.name)
      tagOrder.push({ name: tag.name, description: tag.description })
    }
  }
  for (const operation of operations) {
    if (!seenTags.has(operation.tag)) {
      seenTags.add(operation.tag)
      tagOrder.push({ name: operation.tag, description: '' })
    }
  }

  let firstTag = true
  for (const tag of tagOrder) {
    const tagOperations = operations.filter((item) => item.tag === tag.name)
    if (!tagOperations.length) continue
    if (!firstTag) ensureSpace(doc, 120)
    firstTag = false
    addSectionHeader(doc, tag.name, tag.description)
    for (const entry of tagOperations) {
      renderOperation(doc, spec, entry)
    }
  }

  const schemas = Object.entries(spec.components?.schemas || {})
  if (schemas.length) {
    ensureSpace(doc, 140)
    addSectionHeader(doc, 'Skema Komponen', 'Definisi model data yang direferensikan oleh endpoint.')
    for (const [name, schema] of schemas) {
      addSchemaCard(doc, spec, name, schema)
    }
  }
}

function addFooters(doc, spec) {
  const range = doc.bufferedPageRange()
  const title = cleanText(
    `${spec.info?.title || 'API Specification'} · v${spec.info?.version || '1.0.0'}`,
  )
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index)
    const originalBottom = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    const footerY = doc.page.height - 35
    doc
      .moveTo(MARGIN, footerY - 7)
      .lineTo(doc.page.width - MARGIN, footerY - 7)
      .lineWidth(0.5)
      .strokeColor(COLORS.border)
      .stroke()
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(title, MARGIN, footerY, {
        width: contentWidth(doc) - 110,
        lineBreak: false,
      })
    doc.text(`Halaman ${index + 1} / ${range.count}`, doc.page.width - MARGIN - 100, footerY, {
      width: 100,
      align: 'right',
      lineBreak: false,
    })
    doc.page.margins.bottom = originalBottom
  }
}

function buildOpenApiPdf(spec, options = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: {
          top: MARGIN,
          bottom: FOOTER_MARGIN,
          left: MARGIN,
          right: MARGIN,
        },
        bufferPages: true,
        info: {
          Title: spec.info?.title || 'API Specification',
          Subject: 'Spesifikasi API',
          Author: spec.info?.contact?.name || 'e-TPP',
          Creator: 'e-TPP Mock Server',
          CreationDate: options.generatedAt || new Date(),
        },
      })
      const chunks = []
      doc.on('data', (chunk) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)
      renderDocument(doc, spec, options)
      addFooters(doc, spec)
      doc.end()
    } catch (error) {
      reject(error)
    }
  })
}

module.exports = { buildOpenApiPdf }
