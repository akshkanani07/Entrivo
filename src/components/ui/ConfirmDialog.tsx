"use client";

import React, { useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmText?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "primary";
  isLoading?: boolean;
  confirmDisabled?: boolean;
  children?: React.ReactNode;
}

const iconStyles = {
  danger: "border-danger-fg/30 bg-danger-subtle text-danger-fg",
  warning: "border-warning-fg/30 bg-warning-subtle text-warning-fg",
  primary: "border-brand-fg/30 bg-surface-secondary text-brand-fg",
};

const variantIcons = {
  danger: Trash2,
  warning: AlertTriangle,
  primary: CheckCircle2,
};

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  confirmText,
  cancelLabel,
  variant = "danger",
  isLoading = false,
  confirmDisabled = false,
  children,
}: ConfirmDialogProps) {
  const commonT = useTranslations("common");
  const resolvedCancelLabel = cancelLabel ?? commonT("cancel");
  const resolvedConfirmLabel =
    confirmLabel || confirmText || commonT("confirm");
  const Icon = variantIcons[variant];
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      role="alertdialog"
      closeLabel={commonT("close")}
      closeDisabled={isLoading}
      initialFocusRef={cancelButtonRef}
      closeOnEscape={!isLoading}
      closeOnOverlay={false}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control border ${iconStyles[variant]}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <div className="mt-6 flex flex-col-reverse justify-end gap-2 border-t border-surface-border pt-4 sm:flex-row">
        <Button
          ref={cancelButtonRef}
          variant="secondary"
          onClick={onClose}
          disabled={isLoading}
        >
          {resolvedCancelLabel}
        </Button>
        <Button
          variant={variant === "danger" ? "danger" : "primary"}
          className={
            variant === "warning"
              ? "border-warning-fg bg-warning-subtle text-warning-fg hover:bg-warning-subtle"
              : undefined
          }
          onClick={onConfirm}
          loading={isLoading}
          disabled={confirmDisabled}
        >
          {resolvedConfirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
