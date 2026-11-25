import {Button, ModalCard, ModalOverlay} from "@jannes64/ui";
import {useEffect, useRef, useState} from "react";
import type {AttachmentInfo} from "../../models/message.model.ts";
import {getAttachmentBlob} from "../../services/mailboxUserService.ts";
import {isImage, opensInTab, saveAttachment} from "../../utils/attachments.ts";
import AttachmentChip, {AttachmentChipButton} from "../../components/AttachmentChip.tsx";
import {isNative} from "../../platform.ts";
import {openFileNative} from "../../nativeFiles.ts";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";

interface Preview { url: string, blob: Blob, filename: string, index: number }

// a message for one attachment chip, in place of its size
interface Status { index: number, text: string, error?: boolean }

const NOTE_DURATION = 4000

export default function MessageAttachments({mailbox, folder, uid, attachments}: {
  mailbox: string
  folder: string
  uid: number
  attachments: AttachmentInfo[]
}) {
  const [busy, setBusy] = useState<number | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Android app offline: only the attachment info is in the offline copy, not the files
  const online = useOnline()

  // the object url only lives as long as the preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])
  useEffect(() => () => clearTimeout(noteTimer.current), [])

  if (attachments.length === 0) return null

  function showStatus(next: Status | null) {
    clearTimeout(noteTimer.current)
    setStatus(next)
    // notes go away by themselves, errors stay until the next try
    if (next && !next.error) noteTimer.current = setTimeout(() => setStatus(null), NOTE_DURATION)
  }

  async function load(a: AttachmentInfo) {
    setBusy(a.index)
    showStatus(null)
    const blob = await getAttachmentBlob(mailbox, folder, uid, a.index)
    setBusy(null)
    if (!blob) showStatus({index: a.index, text: "Couldn't load attachment", error: true})
    return blob
  }

  async function open(a: AttachmentInfo) {
    const filename = a.filename || "attachment"
    if (isImage(a.contentType)) {
      const blob = await load(a)
      if (blob) setPreview({url: URL.createObjectURL(blob), blob, filename, index: a.index})
    } else if (isNative) {
      // the WebView can't show files itself: hand it to another app
      const blob = await load(a)
      if (!blob) return
      try {
        await openFileNative(blob, filename, a.contentType)
      } catch {
        showStatus({index: a.index, text: "No app can open this file", error: true})
      }
    } else if (opensInTab(a.contentType)) {
      // open the tab right away, a window.open after the download would count as a popup
      const tab = window.open("", "_blank")
      const blob = await load(a)
      if (!blob) return tab?.close()
      // popups blocked anyway: fall back to downloading it
      if (!tab) return save(a.index, blob, filename)
      const url = URL.createObjectURL(blob)
      tab.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } else {
      await download(a)
    }
  }

  async function save(index: number, blob: Blob, filename: string) {
    try {
      const path = await saveAttachment(blob, filename)
      if (path) showStatus({index, text: `Saved to ${path}`})
    } catch {
      showStatus({index, text: "Couldn't save the file", error: true})
    }
  }

  async function download(a: AttachmentInfo) {
    const blob = await load(a)
    if (blob) await save(a.index, blob, a.filename || "attachment")
  }

  // native: close the preview, the chip says where the file went
  async function savePreview(p: Preview) {
    if (isNative) setPreview(null)
    await save(p.index, p.blob, p.filename)
  }

  const enabled = busy === null && online

  return (
    <>
      <div className="attachment-list" style={{marginTop: 16}}>
        {attachments.map(a => {
          const chipStatus = status?.index === a.index ? status : null
          return (
            <AttachmentChip
              key={a.index}
              filename={a.filename || "attachment"}
              contentType={a.contentType}
              size={a.size}
              busy={busy === a.index}
              error={chipStatus?.error ? chipStatus.text : undefined}
              note={chipStatus && !chipStatus.error ? chipStatus.text : undefined}
              title={online ? undefined : OFFLINE_LABEL}
              onOpen={enabled ? () => open(a) : undefined}
              action={<AttachmentChipButton icon="download" label={online ? "Download" : OFFLINE_LABEL} onClick={() => download(a)} disabled={!enabled} />}
            />
          )
        })}
      </div>

      {preview && (
        <ModalOverlay onDismiss={() => setPreview(null)}>
          <ModalCard className="attachment-preview">
            <div className="attachment-preview-header">
              <span>{preview.filename}</span>
              <div>
                <Button borderless icon="download" iconType="outline" label="Download" onClick={() => savePreview(preview)} />
                <Button borderless icon="close" label="Close" onClick={() => setPreview(null)} />
              </div>
            </div>
            <img src={preview.url} alt={preview.filename} />
          </ModalCard>
        </ModalOverlay>
      )}
    </>
  )
}
