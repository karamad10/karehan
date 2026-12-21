"use client";

import { Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Tone = "primary" | "secondary" | "danger" | "ghost";

const TONE: Record<Tone, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost: "btn-ghost",
};

/**
 * Every button that sends a form. While the server works it shows a spinner and
 * "Working…" text, and the button can't be pressed twice; when it finishes it
 * briefly shows "Done" with a tick. Where a form has several buttons, only the
 * one that was pressed spins (matched by its name/value).
 */
export function SubmitButton({
  children,
  tone = "primary",
  size,
  pendingText = "Working…",
  doneText = "Done",
  className = "",
  name,
  value,
  confirm,
  ...rest
}: {
  children: ReactNode;
  tone?: Tone;
  size?: "sm";
  pendingText?: string;
  doneText?: string | null;
  /** Ask "Are you sure?" first, with this text. For anything that's hard to undo. */
  confirm?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children">) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || data?.get(name) === String(value ?? ""));
  const [done, setDone] = useState(false);
  const wasMine = useRef(false);

  useEffect(() => {
    if (mine) {
      wasMine.current = true;
      return;
    }
    if (!wasMine.current) return;
    wasMine.current = false;
    if (!doneText) return;
    // A just-finished action earns a short "Done" tick. (Timed UI state, set on purpose.)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDone(true);
    const t = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(t);
  }, [mine, doneText]);

  return (
    <button
      {...rest}
      type="submit"
      name={name}
      value={value}
      disabled={pending || rest.disabled}
      aria-busy={mine || undefined}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
        rest.onClick?.(event);
      }}
      className={`${TONE[tone]} ${size === "sm" ? "btn-sm" : ""} ${className}`}
    >
      {mine ? (
        <>
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          <span>{pendingText}</span>
        </>
      ) : done ? (
        <>
          <Check size={16} aria-hidden="true" />
          <span>{doneText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
