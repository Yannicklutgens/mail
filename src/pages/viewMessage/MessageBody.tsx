import {useEffect, useRef, useState} from "react";

export default function MessageBody({html, text}: {html?: string | boolean; text?: string}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)

  // stop observing when the message changes or the component unmounts
  useEffect(() => () => observer.current?.disconnect(), [html])

  function handleLoad() {
    const doc = ref.current?.contentDocument
    if (!doc) return

    const measure = () => setHeight(doc.documentElement.scrollHeight)
    measure()

    observer.current?.disconnect()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(doc.documentElement)
  }

  if (!html) {
    return <pre style={{whiteSpace: "pre-wrap", font: "inherit"}}>{text ?? ""}</pre>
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
  </head><body>${html}</body></html>`

  return (
  <iframe
  ref={ref}
  title="Message"
  sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
  srcDoc={doc}
  onLoad={handleLoad}
  style={{width: "100%", height, border: 0, display: "block",
    borderRadius: "var(--radius)", background: "#fff"}}
  />
  )
}