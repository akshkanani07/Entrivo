"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/StatusPill";

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (data: VerifiedPass) => void;
}

interface VerifiedPass {
  invitationId: string;
  status: string;
  isPreRegistered: boolean;
  isCurrentlyCheckedIn: boolean;
  meetingRoom?: string | null;
  visitor: {
    name: string;
    company?: string | null;
    visitorTypeName?: string | null;
    badgeColor?: string;
    isBlacklisted: boolean;
    blacklistReason?: string | null;
  };
  host: { name: string };
}

interface VerifyResponse {
  error?: string;
  data?: VerifiedPass;
}

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats: string[] }): BarcodeDetectorLike;
}

type WindowWithBarcodeDetector = Window & { BarcodeDetector?: BarcodeDetectorConstructor };

function getErrorName(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "name" in error) {
    return String(error.name);
  }
  return undefined;
}

function isVerifyResponse(value: unknown): value is VerifyResponse {
  return typeof value === "object" && value !== null;
}

export function QRScannerModal({ isOpen, onClose, onVerified }: QRScannerModalProps) {
  const t = useTranslations("checkin");
  const [tokenInput, setTokenInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifiedPass | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasBarcodeSupport, setHasBarcodeSupport] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDetectingRef = useRef(false);

  useEffect(() => {
    setHasBarcodeSupport(typeof window !== "undefined" && Boolean((window as WindowWithBarcodeDetector).BarcodeDetector));
  }, []);

  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current !== null) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    isDetectingRef.current = false;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraActive(false);
    setCameraLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) stopCamera();
  }, [isOpen, stopCamera]);

  useEffect(() => () => {
    if (scanIntervalRef.current !== null) clearInterval(scanIntervalRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const handleVerify = async (tokenToVerify?: string) => {
    const token = tokenToVerify ?? tokenInput.trim();
    if (!token) {
      setError(t("tokenRequired"));
      return;
    }

    setLoading(true);
    setError(null);
    setVerifiedData(null);
    try {
      const response = await fetch("/api/invitations/verify-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const responseBody: unknown = await response.json();
      const data = isVerifyResponse(responseBody) ? responseBody : null;
      if (!response.ok) {
        setError(typeof data?.error === "string" ? data.error : t("invalidQrToken"));
        return;
      }
      if (!data?.data) {
        setError(t("passVerificationFailed"));
        return;
      }
      setVerifiedData(data.data);
    } catch {
      setError(t("passVerificationFailed"));
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    stopCamera();
    setCameraLoading(true);
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(t("cameraUnsupported"));

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraActive(true);

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          setCameraError(t("cameraPlaybackFailed"));
        }
      }

      const Detector = (window as WindowWithBarcodeDetector).BarcodeDetector;
      if (!Detector) {
        setCameraError(t("scannerNotSupported"));
        return;
      }

      let detector: BarcodeDetectorLike;
      try {
        detector = new Detector({ formats: ["qr_code", "code_128", "code_39", "ean_13"] });
      } catch {
        setCameraError(t("scannerNotSupported"));
        return;
      }

      scanIntervalRef.current = setInterval(async () => {
        const currentVideo = videoRef.current;
        if (!currentVideo || currentVideo.readyState < 2 || isDetectingRef.current) return;
        isDetectingRef.current = true;
        try {
          const barcodes = await detector.detect(currentVideo);
          const rawValue = barcodes[0]?.rawValue;
          if (rawValue) {
            if ("vibrate" in navigator) {
              try {
                navigator.vibrate(100);
              } catch {
                // Haptic feedback is optional; keep scanning if the browser blocks it.
              }
            }
            stopCamera();
            setTokenInput(rawValue);
            void handleVerify(rawValue);
          }
        } catch {
          setCameraError(t("scannerDetectionFailed"));
        } finally {
          isDetectingRef.current = false;
        }
      }, 350);
    } catch (cameraFailure: unknown) {
      const errorName = getErrorName(cameraFailure);
      if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError") {
        setCameraError(t("scannerCameraDenied"));
      } else if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
        setCameraError(t("scannerCameraMissing"));
      } else if (errorName === "NotReadableError" || errorName === "TrackStartError") {
        setCameraError(t("scannerCameraBusy"));
      } else if (cameraFailure instanceof Error && cameraFailure.message === t("cameraUnsupported")) {
        setCameraError(t("cameraUnsupported"));
      } else {
        setCameraError(t("cameraUnavailable"));
      }
      stopCamera();
    } finally {
      setCameraLoading(false);
    }
  };

  const handleModalClose = () => {
    stopCamera();
    onClose();
  };

  const handleProceed = () => {
    if (verifiedData && !isBlocked && !verifiedData.visitor.isBlacklisted) {
      onVerified(verifiedData);
      handleModalClose();
    }
  };

  const isBlocked = Boolean(
    verifiedData &&
      (verifiedData.visitor.isBlacklisted ||
        verifiedData.status !== "APPROVED" ||
        verifiedData.isCurrentlyCheckedIn),
  );
  const hasWarning = Boolean(verifiedData && !isBlocked && !verifiedData.isPreRegistered);

  const getResultMessage = () => {
    if (!verifiedData) return "";
    if (verifiedData.visitor.isBlacklisted) {
      return t("entryBlockedReason", {
        reason: verifiedData.visitor.blacklistReason || t("watchlistFallback"),
      });
    }
    if (verifiedData.status !== "APPROVED") {
      return t("invitationNotApproved", {
        status: verifiedData.status.toLowerCase().replaceAll("_", " "),
      });
    }
    if (verifiedData.isCurrentlyCheckedIn) return t("alreadyCheckedIn");
    if (hasWarning) return t("preregistrationIncomplete");
    return t("passVerified");
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleModalClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-1rem)] max-w-lg overflow-y-auto rounded-2xl p-0 sm:max-h-[calc(100dvh-2rem)] [&>button]:hidden">
        <DialogHeader className="flex-row items-center justify-between border-b border-border px-5 py-4 text-left sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <QrCode aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base">{t("scanVisitorPass")}</DialogTitle>
              <DialogDescription className="mt-1 text-xs">{t("securityFastScanner")}</DialogDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleModalClose}
            aria-label={t("closeScanner")}
          >
            <X aria-hidden="true" />
          </Button>
        </DialogHeader>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="relative flex h-52 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
            {isCameraActive ? (
              <>
                <video ref={videoRef} playsInline muted aria-label={t("scannerCameraPreview")} className="h-full w-full object-cover" />
                <div aria-hidden="true" className="pointer-events-none absolute flex h-36 w-36 items-center justify-center rounded-xl border-2 border-primary/70">
                  <div className="h-full w-full rounded-lg border border-dashed border-primary-foreground/50" />
                </div>
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-success">
                    {t("cameraScanning")}
                  </span>
                  <Button type="button" variant="destructive" size="sm" onClick={stopCamera}>
                    <CameraOff aria-hidden="true" />
                    {t("stop")}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-border bg-card text-muted-foreground">
                  <QrCode className="h-10 w-10" />
                </div>
                <span className="mt-3 text-center text-xs text-muted-foreground">{t("alignBarcode")}</span>
                <Button type="button" className="mt-3" onClick={() => void startCamera()} disabled={cameraLoading}>
                  {cameraLoading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Camera aria-hidden="true" />}
                  {cameraLoading ? t("activatingCamera") : t("scanWithCamera")}
                </Button>
              </>
            )}
          </div>

          {cameraError && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              <div className="flex items-start gap-2">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">{t("cameraAccessNotice")}</p>
                  <p>{cameraError}</p>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void startCamera()} disabled={cameraLoading}>
                <RefreshCw aria-hidden="true" />
                {t("retry")}
              </Button>
            </div>
          )}

          {!hasBarcodeSupport && (
            <p className="text-xs text-muted-foreground">{t("scannerNotSupported")}</p>
          )}

          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void handleVerify();
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="visitor-pass-token"
                type="text"
                autoComplete="off"
                placeholder={t("passTokenPlaceholder")}
                value={tokenInput}
                onChange={(event) => setTokenInput(event.target.value)}
                aria-label={t("passTokenLabel")}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "pass-token-error" : undefined}
                className="pl-10"
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
              {t("verify")}
            </Button>
          </form>

          {error && (
            <div id="pass-token-error" role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {verifiedData && (
            <section
              aria-live="polite"
              className={`space-y-3 rounded-xl border p-4 ${
                isBlocked
                  ? "border-destructive/30 bg-destructive/10"
                  : hasWarning
                    ? "border-warning/30 bg-warning/10"
                    : "border-success/30 bg-success/10"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    isBlocked ? "bg-destructive/10 text-destructive" : hasWarning ? "bg-warning/10 text-warning" : "bg-success/10 text-success"
                  }`}>
                    {isBlocked
                      ? <ShieldAlert aria-hidden="true" className="h-5 w-5" />
                      : <CheckCircle2 aria-hidden="true" className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <StatusPill tone={isBlocked ? "danger" : hasWarning ? "warning" : "success"}>
                      {isBlocked ? t("statusBlocked") : hasWarning ? t("statusWarning") : t("statusPassed")}
                    </StatusPill>
                    <h3 className="break-words font-semibold text-foreground">{verifiedData.visitor.name}</h3>
                    <p className="break-words text-xs text-muted-foreground">
                      {t("visitorCompanyHost", {
                        company: verifiedData.visitor.company || t("companyNotProvided"),
                        host: verifiedData.host.name,
                      })}
                    </p>
                  </div>
                </div>
                {verifiedData.visitor.visitorTypeName && (
                  <span className="max-w-full break-words rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
                    {verifiedData.visitor.visitorTypeName}
                  </span>
                )}
              </div>
              <p className="text-sm text-foreground">{getResultMessage()}</p>
              {!isBlocked && (
                <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="break-words text-xs text-muted-foreground">
                    {t("roomName", { room: verifiedData.meetingRoom || t("executiveSuite") })}
                  </span>
                  <Button type="button" onClick={handleProceed}>
                    {hasWarning ? t("continueManualChecks") : t("proceedCheckin")}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
