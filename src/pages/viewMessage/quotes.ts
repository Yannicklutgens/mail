// Turns quoted reply history into nested blockquotes, each behind its own "▸ Quoted text" toggle
// under the visible "X wrote:" line. <details> needs no scripts, so it works in the sandboxed iframe.

const SUMMARY = `<summary>Quoted text</summary>`

interface Line { depth: number; content: string; attr?: boolean }

export function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

// expects escaped text
function linkEmails(html: string) {
  return html.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, email => `<a href="mailto:${email}">${email}</a>`)
}

export function textToHtml(text: string) {
  let lines: Line[] = text.replace(/\r\n?/g, "\n").split("\n").map(line => {
    const marker = /^(?:>[ \t]?)+/.exec(line)?.[0] ?? ""
    return {
      depth: (marker.match(/>/g) ?? []).length,
      content: line.slice(marker.length).trimEnd(),
    }
  })

  // the next non-empty line after i, or undefined
  const nextContent = (from: Line[], i: number) => from.slice(i + 1).find(l => l.content !== "")

  // drop the empty ">" lines that close a quote ("> > >", "> >", ">" at the end)
  lines = lines.filter((line, i) => {
    if (line.content !== "" || line.depth === 0) return true
    const next = nextContent(lines, i)
    return next !== undefined && next.depth >= line.depth
  })

  // a line followed by a deeper one is the "X wrote:" line of that quote; drop blanks in between
  lines.forEach((line, i) => {
    if (line.content !== "" && (nextContent(lines, i)?.depth ?? 0) > line.depth) line.attr = true
  })
  lines = lines.filter((line, i) => {
    if (line.content !== "") return true
    const previous = lines.slice(0, i).reverse().find(l => l.content !== "")
    return !previous?.attr
  })

  // a quote that ends the mail starts collapsed; with inline replies the top level stays open
  const start = lines.findIndex(l => l.depth > 0 || l.attr)
  const tail = start === -1 ? [] : lines.slice(start)
  const repliesInline = tail.some(l => l.depth === 0 && l.content !== "" && !l.attr)
    || tail.filter(l => l.depth === 0 && l.attr).length > 1

  return render(lines, repliesInline)
}

function render(lines: Line[], openTopLevel: boolean) {
  let html = ""
  let depth = 0
  let run: string[] = []

  // lines of one depth joined with <br>; blank lines at the edges are left to the block margins
  const flush = () => {
    while (run.length && run[0] === "") run.shift()
    while (run.length && run[run.length - 1] === "") run.pop()
    if (run.length) html += run.map(escapeHtml).join("<br>")
    run = []
  }

  for (const line of lines) {
    if (line.depth !== depth) {
      flush()
      for (; depth < line.depth; depth++) {
        const open = depth === 0 && openTopLevel ? " open" : ""
        html += `<details class="quote"${open}>${SUMMARY}<blockquote>`
      }
      for (; depth > line.depth; depth--) html += "</blockquote></details>"
    }
    if (line.attr) {
      flush()
      html += `<div class="quote-attr">${linkEmails(escapeHtml(line.content))}</div>`
    } else {
      run.push(line.content)
    }
  }
  flush()
  return html + "</blockquote></details>".repeat(depth)
}

// Gmail, Thunderbird, Apple Mail, Outlook
const QUOTE_SELECTOR = `.gmail_quote, .moz-cite-prefix, blockquote[type="cite"], #divRplyFwdMsg`

export function collapseHtmlQuote(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html")
  const quote = doc.body.querySelector(QUOTE_SELECTOR)
  if (!quote) return html

  // everything after the quote's own parent must be empty, or this is an inline reply
  for (let node = quote.parentElement; node && node !== doc.body; node = node.parentElement) {
    for (let sibling = node.nextSibling; sibling; sibling = sibling.nextSibling) {
      if (hasContent(sibling)) return html
    }
  }

  // the attribution stays visible above the toggle, only the quoted body goes inside
  let first: Node | null = quote
  if (quote.matches(".moz-cite-prefix, #divRplyFwdMsg")) {
    first = quote.nextSibling
  } else if (quote.matches(".gmail_quote")) {
    const attr = quote.querySelector(":scope > .gmail_attr")
    if (attr) quote.before(attr)
  }

  const parts: Node[] = []
  for (let node = first; node; node = node.nextSibling) parts.push(node)
  if (!parts.some(hasContent)) return html

  const details = doc.createElement("details")
  details.className = "quote"
  details.innerHTML = SUMMARY
  parts[0].parentNode!.insertBefore(details, parts[0])
  details.append(...parts)

  const styles = Array.from(doc.head.querySelectorAll(`style, link[rel~="stylesheet"]`))
    .map(el => el.outerHTML).join("")
  return styles + doc.body.innerHTML
}

function hasContent(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent!.trim() !== ""
  if (!(node instanceof Element)) return false
  return node.textContent!.trim() !== "" || node.tagName === "IMG" || node.querySelector("img") !== null
}
