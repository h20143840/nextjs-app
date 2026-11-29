"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

// Reusable popup card built on the native <dialog> element.
// Usage:
//   <Modal open={isOpen} title="Edit project" onClose={() => setIsOpen(false)}>
//     ...form...
//   </Modal>
// Any extra props (e.g. role, aria-describedby) are passed on to <dialog>.
export default function Modal({ open, title, onClose, children, ...rest }) {
  const dialogRef = useRef(null);
  // Unique id per Modal, so two popups on one page don't share id="modal-title"
  const titleId = useId();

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
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 backdrop:bg-slate-900/60 motion-safe:backdrop:backdrop-blur-sm"
      {...rest}
    >
      <div className="card">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold text-heading">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="icon-btn text-muted hover:bg-page"
            aria-label="Close"
            title="Close"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Only render the content while open, so it starts fresh each time
            and doesn't fetch data in the background while hidden */}
        {open ? children : null}
      </div>
    </dialog>
  );
}
