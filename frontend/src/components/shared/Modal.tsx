"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function Modal({ open, onClose, label, className = "", children }: {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      dialog.classList.remove("is-closing");
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (!dialog.open) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.nexusMotion === "reduced";
    if (reduced) {
      dialog.close();
      return;
    }
    dialog.classList.add("is-closing");
    const timer = window.setTimeout(() => {
      dialog.close();
      dialog.classList.remove("is-closing");
    }, 160);
    return () => window.clearTimeout(timer);
  }, [open]);

  return <dialog ref={ref} className={("nx-modal " + className).trim()} aria-label={label} id={id}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    {children}
  </dialog>;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, children }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
}) {
  return <Modal open={open} onClose={onClose} label={title} className="confirm-modal">
    <h2>{title}</h2>
    <p>{children}</p>
    <div className="confirm-actions">
      <button type="button" onClick={onClose}>Cancel</button>
      <button type="button" className="confirm-danger" onClick={onConfirm}>Delete</button>
    </div>
  </Modal>;
}
