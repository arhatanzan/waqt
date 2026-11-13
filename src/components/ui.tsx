import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

export function Notice({
  role = "alert",
  children,
}: {
  role?: "alert" | "status";
  children: React.ReactNode;
}) {
  return (
    <div className="notice" role={role}>
      {children}
    </div>
  );
}

export function ErrorNotice({
  error,
  onRetry,
}: {
  error: string;
  onRetry?: () => void;
}) {
  return (
    <Notice role="alert">
      <div className="error-notice">
        <AlertCircle size={16} />
        <span>{error}</span>
        {onRetry && (
          <button
            className="text-button small"
            onClick={onRetry}
            aria-label="Retry loading"
          >
            <RotateCcw size={14} /> Retry
          </button>
        )}
      </div>
    </Notice>
  );
}

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="spinner" />
      <p>{message}</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  action,
}: {
  icon?: React.ComponentType<{ size: number }>;
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={32} />}
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export function AsyncButton({
  children,
  loading,
  disabled,
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
}) {
  return (
    <button disabled={disabled || loading} onClick={onClick} {...props}>
      {loading ? "Loading..." : children}
    </button>
  );
}
