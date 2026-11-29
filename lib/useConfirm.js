"use client";

import { useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import Modal from "@/components/Modal";

// A styled replacement for window.confirm().
//
// Usage in a component:
//   const [confirm, confirmDialog] = useConfirm();
//   ...
//   const ok = await confirm({ title: "Delete project?", message: "..." });
//   if (!ok) return;
//   ...
//   return (<div> ... {confirmDialog} </div>);
export function useConfirm() {
  const [options, setOptions] = useState(null); // null = closed
  const resolveRef = useRef(null); // the waiting Promise's "resolve" function
  const messageId = useId();

  // Opens the popup and returns a Promise that resolves to true/false
  function confirm(newOptions) {
    setOptions(newOptions);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
    });
  }

  // Closes the popup and gives the answer back to whoever is awaiting confirm()
  function answer(value) {
    setOptions(null);
    if (resolveRef.current) {
      resolveRef.current(value);
      resolveRef.current = null; // so a second close event can't answer again
    }
  }

  const confirmDialog = (
    <Modal
      open={options !== null}
      title={options?.title ?? ""}
      onClose={() => answer(false)}
      role="alertdialog"
      aria-describedby={messageId}
    >
      {options ? (
        <div className="space-y-6">
          <p id={messageId} className="text-body">
            {options.message}
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => answer(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => answer(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              {options.confirmLabel ?? "Delete"}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );

  return [confirm, confirmDialog];
}
