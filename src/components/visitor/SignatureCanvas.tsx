"use client";

import React, { useRef, useState } from "react";
import { Check, PenTool, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";

interface SignatureCanvasProps {
  onSave: (dataUrl: string) => void;
  onClear?: () => void;
}

export function SignatureCanvas({ onSave, onClear }: SignatureCanvasProps) {
  const t = useTranslations("checkin");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [typedName, setTypedName] = useState("");

  const getContext = () => canvasRef.current?.getContext("2d") ?? null;

  const startDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    context.strokeStyle = getComputedStyle(canvas).color;
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(x, y);
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
  };

  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    context.lineTo(x, y);
    context.stroke();
  };

  const stopDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    getContext()?.beginPath();
    if (!canvas) return;
    setHasSignature(true);
    onSave(canvas.toDataURL("image/png"));
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = getContext();
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    setHasSignature(false);
    setTypedName("");
    onClear?.();
  };

  const saveTypedSignature = () => {
    const canvas = canvasRef.current;
    const context = getContext();
    const name = typedName.trim();
    if (!canvas || !context || !name) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = getComputedStyle(canvas).color;
    context.font = "italic 34px cursive";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(name.slice(0, 40), canvas.width / 2, canvas.height / 2, canvas.width - 32);
    setHasSignature(true);
    onSave(canvas.toDataURL("image/png"));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
        <canvas
          ref={canvasRef}
          width={420}
          height={160}
          role="img"
          aria-label={t("signatureCanvasLabel")}
          aria-describedby="signature-instructions"
          onPointerDown={startDrawing}
          onPointerMove={draw}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onLostPointerCapture={() => {
            drawingRef.current = false;
          }}
          className="h-36 w-full touch-none cursor-crosshair text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {!hasSignature && (
          <div
            id="signature-instructions"
            className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            <PenTool aria-hidden="true" className="h-4 w-4" />
            {t("signHere")}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{t("digitalAcknowledgment")}</span>
        <Button type="button" variant="ghost" size="sm" onClick={clearCanvas}>
          <RotateCcw aria-hidden="true" />
          {t("clear")}
        </Button>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <label htmlFor="typed-visitor-signature" className="text-sm font-medium text-foreground">
          {t("typedSignatureLabel")}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="typed-visitor-signature"
            autoComplete="name"
            maxLength={100}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            aria-label={t("typedSignatureLabel")}
            className="min-w-0 flex-1"
          />
          <Button type="button" onClick={saveTypedSignature} disabled={!typedName.trim()}>
            <Check aria-hidden="true" />
            {t("useTypedSignature")}
          </Button>
        </div>
      </div>
    </div>
  );
}
