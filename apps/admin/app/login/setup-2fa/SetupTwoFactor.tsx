"use client";
import { useActionState, useTransition, useState } from "react";
import { AuthMessage } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { finishSetupAction, startSetupAction, type SetupState } from "../two-factor-actions";

/** Two steps: get a QR code, then prove the app works with its first code. */
export function SetupTwoFactor() {
  const [started, setStarted] = useState<SetupState | null>(null);
  const [starting, startTransition] = useTransition();

  if (!started?.factorId) {
    return (
      <div className="space-y-4">
        {started?.error ? <AuthMessage tone="error">{started.error}</AuthMessage> : null}
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or 1Password).</li>
          <li>Press the button below and scan the QR code with it.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <button
          type="button"
          className="btn-primary w-full"
          disabled={starting}
          onClick={() => startTransition(async () => setStarted(await startSetupAction()))}
        >
          {starting ? "Preparing…" : "Show my QR code"}
        </button>
      </div>
    );
  }
  return <ScanAndConfirm initial={started} />;
}

function ScanAndConfirm({ initial }: { initial: SetupState }) {
  const [state, action] = useActionState(finishSetupAction, initial);
  return (
    <form action={action} className="space-y-4">
      {state.error ? <AuthMessage tone="error">{state.error}</AuthMessage> : null}
      {/* Supabase returns the QR code as an SVG data URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={state.qrCode} alt="QR code for your authenticator app" width={192} height={192} className="mx-auto rounded-md bg-white p-2" />
      <p className="text-center text-xs text-muted">
        Can&apos;t scan? Type this key in the app instead:
        <br />
        <code data-testid="totp-secret" className="select-all break-all font-mono text-sm text-ink">
          {state.secret}
        </code>
      </p>
      <label className="block">
        <span className="field-label">6-digit code from the app</span>
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
          placeholder="123456"
          className="field tracking-widest"
        />
      </label>
      <SubmitButton className="w-full" pendingText="Checking…" doneText={null}>
        Finish setup
      </SubmitButton>
    </form>
  );
}
