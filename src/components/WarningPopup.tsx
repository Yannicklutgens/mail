import {Button, Modal} from "@jannes64/ui";
import {useState} from "react";

export default function WarningPopup({onClose, next, message}: {onClose: () => void, next: () => void, message: string}) {

  const [busy, setBusy] = useState(false);

  async function confirm() {
    if(busy) return;
    setBusy(true)
    try {
      await next()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal onDismiss={onClose}>
      <h3>Warning</h3>
      <p>{message}</p>
      <div className="page-actions">
        <Button
          variant="default"
          onClick={onClose}
        >Cancel</Button>
        <Button
          variant="primary"
          onClick={confirm}
          disabled={busy}
        >Confirm</Button>

      </div>
    </Modal>
  )
}