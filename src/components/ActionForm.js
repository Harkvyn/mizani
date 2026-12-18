"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "Menyimpan…",
  disabled,
  ...rest
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} {...rest}>
      {pending ? pendingText : children}
    </button>
  );
}

// Form yang memanggil server action dan menampilkan pesan hasil ({ ok } / { error })
export function ActionForm({ action, children, className = "", resetOnSuccess = false }) {
  const [state, formAction] = useActionState(async (prev, formData) => {
    try {
      const res = await action(formData);
      return { ...(res || {}), at: Date.now() };
    } catch (err) {
      // redirect() dari server action harus tetap diteruskan ke Next.js
      if (String(err?.digest || "").startsWith("NEXT_REDIRECT")) throw err;
      return { error: "Koneksi ke server terputus. Silakan coba lagi.", at: Date.now() };
    }
  }, null);
  return (
    <form
      action={formAction}
      className={className}
      key={resetOnSuccess && state?.ok ? state.at : undefined}
    >
      {children}
      {state?.error && (
        <p role="alert" className="mt-3 text-sm text-urgent">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="mt-3 text-sm text-ok">
          {state.ok}
        </p>
      )}
    </form>
  );
}
