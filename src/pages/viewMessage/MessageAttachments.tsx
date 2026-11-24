import {Button, ModalCard, ModalOverlay} from "@jannes64/ui";
import {useEffect, useState} from "react";
import type {AttachmentInfo} from "../../models/message.model.ts";
import {getAttachmentBlob} from "../../services/mailboxUserService.ts";
import {downloadBlob, isImage, opensInTab} from "../../utils/attachments.ts";
import AttachmentChip, {AttachmentChipButton} from "../../components/AttachmentChip.tsx";

interface Preview { url: string, blob: Blob, filename: string }

export default function MessageAttachments({mailbox, folder, uid, attachments}: {
  mailbox: string
  folder: string
  uid: number
  attachments: AttachmentInfo[]
}) {
  const [busy, setBusy] = useState<number | null>(null)
  const [failed, setFailed] = useState<number | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)

  // the object url only lives as long as the preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  if (attachments.length === 0) return null

  async function load(a: AttachmentInfo) {
    setBusy(a.index)
    setFailed(null)
    const blob = await getAttachmentBlob(mailbox, folder, uid, a.index)
    setBusy(null)
    if (!blob) setFailed(a.index)
    return blob
  }

  async function open(a: AttachmentInfo) {
    const filename = a.filename || "attachment"
    if (isImage(a.contentType)) {
      const blob = await load(a)
      if (blob) setPreview({url: URL.createObjectURL(blob), blob, filename})
    } else if (opensInTab(a.contentType)) {
      // open the tab right away, a window.open after the download would count as a popup
      const tab = window.open("", "_blank")
      const blob = await load(a)
      if (!blob) return tab?.close()
      // popups blocked anyway: fall back to downloading it
      if (!tab) return downloadBlob(blob, filename)
      const url = URL.createObjectURL(blob)
      tab.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } else {
      await download(a)
    }
  }

  async function download(a: AttachmentInfo) {
    const blob = await load(a)
    if (blob) downloadBlob(blob, a.filename || "attachment")
  }

  return (
    <>
      <div className="attachment-list" style={{marginTop: 16}}>
        {attachments.map(a => (
          <AttachmentChip
            key={a.index}
            filename={a.filename || "attachment"}
            contentType={a.contentType}
            size={a.size}
            busy={busy === a.index}
            error={failed === a.index ? "Couldn't load attachment" : undefined}
            onOpen={busy === null ? () => open(a) : undefined}
            action={<AttachmentChipButton icon="download" label="Download" onClick={() => download(a)} disabled={busy !== null} />}
          />
        ))}
      </div>

      {preview && (
        <ModalOverlay onDismiss={() => setPreview(null)}>
          <ModalCard className="attachment-preview">
            <div className="attachment-preview-header">
              <span>{preview.filename}</span>
              <div>
                <Button borderless icon="download" iconType="outline" label="Download" onClick={() => downloadBlob(preview.blob, preview.filename)} />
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
