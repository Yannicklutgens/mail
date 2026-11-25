import {useEffect, useMemo, useRef, useState} from "react";
import {collapseHtmlQuote, textToHtml} from "./quotes.ts";
import {isNative} from "../../platform.ts";
import {openLinkNative} from "../../nativeLinks.ts";

export default function MessageBody({html, text}: {html?: string | boolean; text?: string}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const observedDoc = useRef<Document | null>(null)

  // plain-text mails go through the same white iframe as html mails
  const body = useMemo(() => typeof html === "string" && html
    ? collapseHtmlQuote(html)
    : `<div class="plain">${textToHtml(text ?? "")}</div>`, [html, text])

  function setup(doc: Document) {
    if (observedDoc.current === doc) return
    observedDoc.current = doc

    // Android app: target=_blank does nothing in the WebView, open links natively.
    // The listener goes away with the document when the message changes
    if (isNative) {
      doc.addEventListener("click", e => {
        const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
        // jumps within the mail keep working as they are
        if (!a || a.getAttribute("href")?.startsWith("#")) return
        e.preventDefault()
        openLinkNative(a.href)
      })
    }

    // images resize the document as they arrive, the observer picks that up
    const measure = () => setHeight(doc.documentElement.scrollHeight)
    measure()

    observer.current?.disconnect()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(doc.documentElement)
  }

  // measure as soon as the srcdoc is parsed instead of waiting for the load event,
  // which blocks on every (possibly slow) remote image
  useEffect(() => {
    let frame = 0
    // when switching messages the previous document lingers until the new srcdoc commits
    const previous = ref.current?.contentDocument
    const poll = () => {
      const doc = ref.current?.contentDocument
      if (doc && doc !== previous && doc.URL === "about:srcdoc" && doc.readyState !== "loading") setup(doc)
      else frame = requestAnimationFrame(poll)
    }
    poll()

    // stop polling/observing when the message changes or the component unmounts
    return () => {
      cancelAnimationFrame(frame)
      observer.current?.disconnect()
      observedDoc.current = null
    }
  }, [body])

  function handleLoad() {
    const doc = ref.current?.contentDocument
    if (doc) setup(doc)
  }

  const doc = `<!doctype html><html><head>
    <meta charset="utf-8">
    <base target="_blank">
    <style>
      html, body { margin: 0; overflow: hidden; }
      body { background: #fff; color: #000;
             font-family: system-ui, sans-serif; overflow-wrap: anywhere; }
      img { max-width: 100%; height: auto; }
      table { max-width: 100% !important; }
      .plain { white-space: pre-wrap; }
      .plain blockquote { margin: 4px 0 4px 2px; padding-left: 12px; border-left: 2px solid #ccc; color: #555; }
      .quote-attr { color: #555; margin: 12px 0 2px; }
      .quote-attr a { color: #1a73e8; }
      details.quote > summary { list-style: none; display: inline-block; cursor: pointer; color: #888;
                                font-size: 0.9em; margin-bottom: 4px; user-select: none; }
      details.quote > summary::-webkit-details-marker { display: none; }
      details.quote > summary::before { content: "▸"; display: inline-block; width: 1em; transition: transform .15s; }
      details.quote[open] > summary::before { transform: rotate(90deg); }
      details.quote > summary:hover { color: #555; }
    </style>
  </head><body>${body}</body></html>`

  return (
  <iframe
  ref={ref}
  title="Message"
  sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
  srcDoc={doc}
  onLoad={handleLoad}
  style={{width: "100%", height, border: 0, display: "block", background: "#fff"}}
  />
  )
}
