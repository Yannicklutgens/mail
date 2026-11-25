import {Button, Icon, Spinner} from "@jannes64/ui";
import type {ReactNode} from "react";
import {attachmentIcon, formatSize} from "../utils/attachments.ts";
import "./AttachmentChip.css";

// a file in the message view or compose window: icon, name, size and an action (download / remove).
// note: shown instead of the size for a moment (e.g. where a download was saved)
export default function AttachmentChip({filename, contentType, size, busy, error, note, title, onOpen, action}: {
  filename: string
  contentType: string
  size: number
  busy?: boolean
  error?: string
  note?: string
  title?: string
  onOpen?: () => void
  action?: ReactNode
}) {
  return (
    <div className={"attachment-chip" + (error ? " error" : "")} title={error ?? note ?? title ?? filename}>
      <button type="button" className="attachment-chip-main" onClick={onOpen} disabled={!onOpen}>
        {busy ? <Spinner /> : <Icon name={error ? "alert-circle" : attachmentIcon(contentType)} type="outline" color={error ? "danger" : "muted"} size={18} />}
        <span className="attachment-chip-name">{filename}</span>
        <span className="attachment-chip-size">{error ?? note ?? formatSize(size)}</span>
      </button>
      {action}
    </div>
  )
}

export function AttachmentChipButton(props: {icon: string, label: string, onClick: () => void, disabled?: boolean}) {
  return <Button borderless iconType="outline" {...props} />
}
