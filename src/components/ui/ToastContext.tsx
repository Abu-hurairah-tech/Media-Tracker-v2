import React, { createContext, useCallback, useContext, useRef, useState } from "react";

interface ToastContextValue {
  showToast: (message: string, variant?: "success" | "error" | "info") => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string>("");
  const [visible, setVisible] = useState(false);
  const [variant, setVariant] = useState<"success" | "error" | "info">("success");
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, type: "success" | "error" | "info" = "success") => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setMessage(msg);
      setVariant(type);
      setVisible(true);
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 2600);
    },
    [],
  );

  const styleOverride: React.CSSProperties =
    variant === "error"
      ? { color: "#ff4757", borderColor: "rgba(255, 71, 87, 0.45)" }
      : variant === "info"
        ? { color: "#3498db", borderColor: "rgba(52, 152, 219, 0.45)" }
        : {};

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        id="toast-notification"
        role="status"
        aria-live="polite"
        className={`toast ${visible ? "show" : ""}`}
        style={styleOverride}
      >
        {message}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
