import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import "./ToastViewport.css";

const icons = { success: CheckCircle2, error: AlertCircle, info: Info };

const ToastViewport = () => {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const showToast = (event) => {
      const detail = event.detail || {};
      setToast({
        id: Date.now(),
        type: ["success", "error", "info"].includes(detail.type) ? detail.type : "info",
        message: detail.message || "Something went wrong. Please try again.",
      });
    };
    window.addEventListener("healingstar:toast", showToast);
    return () => window.removeEventListener("healingstar:toast", showToast);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  const Icon = icons[toast.type] || Info;

  return (
    <div className={`hs-toast hs-toast--${toast.type}`} role="status" aria-live="polite">
      <Icon size={19} aria-hidden="true" />
      <span>{toast.message}</span>
      <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={17} /></button>
    </div>
  );
};

export default ToastViewport;
