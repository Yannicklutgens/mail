import {useEffect, useRef, useState} from "react";

export default function MessageBody({html, text}: {html?: string | boolean; text?: string}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const observedDoc = useRef<Document | null>(null)

  // plain-text mails go through the same white iframe as html mails
  const body = typeof html === "string" && html
    ? html
    : `<pre style="white-space: pre-wrap; font: inherit; margin: 0">${escapeHtml(text ?? "")}</pre>`

  function setup(doc: Document) {
    if (observedDoc.current === doc) return
    observedDoc.current = doc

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
      body { padding: 16px; background: #fff; color: #000;
             font-family: system-ui, sans-serif; overflow-wrap: anywhere; }
      img { max-width: 100%; height: auto; }
      table { max-width: 100% !important; }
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

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}
