"use client";

import { useEffect, useRef } from "react";

// Reusable popup card built on the native <dialog> element.
// Usage:
//   <Modal open={isOpen} title="Edit project" onClose={() => setIsOpen(false)}>
//     ...form...
//   </Modal>
export default function Modal({ open, title, onClose, children }) {
  const dialogRef = useRef(null);

  // Keep the real <dialog> in sync with the `open` prop
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // A click on the dark area outside the card lands on the <dialog> itself
  function handleClick(event) {
    if (event.target === dialogRef.current) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleClick}
      aria-labelledby="modal-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg bg-transparent p-0 backdrop:bg-slate-900/60 motion-safe:backdrop:backdrop-blur-sm"
    >
      <div className="card">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="modal-title" className="text-lg font-semibold text-heading">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary min-h-11 min-w-11"
            aria-label="Close"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        {/* Only render the form while open, so it starts fresh each time
            and doesn't fetch data in the background while hidden */}
        {open ? children : null}
      </div>
    </dialog>
  );
}
