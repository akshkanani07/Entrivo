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
  danger: "bg-destructive/10 text-destructive",
  warning: "bg-warning/10 text-warning",
  primary: "bg-primary/10 text-primary",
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
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${iconStyles[variant]}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <div className="mt-6 flex flex-col-reverse justify-end gap-2 border-t border-border pt-4 sm:flex-row">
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
              ? "bg-warning/10 text-warning hover:bg-warning/20"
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
