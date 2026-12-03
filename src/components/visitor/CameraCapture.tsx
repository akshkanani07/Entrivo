"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  SwitchCamera,
  Timer,
  Upload,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/StatusPill";

interface CameraCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onClear?: () => void;
  initialImage?: string | null;
  autoStart?: boolean;
}

type CaptureMode = "CAMERA" | "UPLOAD";
type CameraFacing = "user" | "environment";

function getCameraErrorName(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "name" in error) {
    return String(error.name);
  }
  return undefined;
}

export function CameraCapture({
  onCapture,
  onClear,
  initialImage,
  autoStart = true,
}: CameraCaptureProps) {
  const t = useTranslations("checkin");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoStartAttemptedRef = useRef(false);
  const [activeTab, setActiveTab] = useState<CaptureMode>("CAMERA");
  const [capturedImage, setCapturedImage] = useState<string | null>(initialImage ?? null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<CameraFacing>("user");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraActive(false);
  }, []);

  const startCamera = useCallback(async (facing: CameraFacing = facingMode) => {
    autoStartAttemptedRef.current = true;
    setIsStartingCamera(true);
    setCameraError(null);
    stopCamera();

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(t("cameraUnsupported"));
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = mediaStream;
      setFacingMode(facing);
      setIsCameraActive(true);
      const video = videoRef.current;
      if (video) {
        video.srcObject = mediaStream;
        try {
          await video.play();
        } catch {
          setCameraError(t("cameraPlaybackFailed"));
        }
      }
    } catch (error: unknown) {
      const errorName = getCameraErrorName(error);
      if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError") {
        setCameraError(t("cameraPermissionDenied"));
      } else if (errorName === "NotFoundError" || errorName === "DevicesNotFoundError") {
        setCameraError(t("cameraNotFound"));
      } else if (errorName === "NotReadableError" || errorName === "TrackStartError") {
        setCameraError(t("cameraInUse"));
      } else if (error instanceof Error && error.message === t("cameraUnsupported")) {
        setCameraError(t("cameraUnsupported"));
      } else {
        setCameraError(t("cameraUnavailable"));
      }
      stopCamera();
    } finally {
      setIsStartingCamera(false);
    }
  }, [facingMode, stopCamera, t]);

  useEffect(() => {
    if (autoStart && !capturedImage && activeTab === "CAMERA" && !autoStartAttemptedRef.current) {
      void startCamera();
    }
  }, [activeTab, autoStart, capturedImage, startCamera]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const takeSnapshot = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 250);
    const videoWidth = video.videoWidth || 640;
    const videoHeight = video.videoHeight || 480;
    const minDimension = Math.min(videoWidth, videoHeight);
    const startX = (videoWidth - minDimension) / 2;
    const startY = (videoHeight - minDimension) / 2;
    const outputSize = 480;
    canvas.width = outputSize;
    canvas.height = outputSize;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError(t("photoCaptureFailed"));
      return;
    }

    if (facingMode === "user") {
      context.translate(outputSize, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, startX, startY, minDimension, minDimension, 0, 0, outputSize, outputSize);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedImage(dataUrl);
    onCapture(dataUrl);
    stopCamera();
  }, [facingMode, onCapture, stopCamera, t]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => window.clearTimeout(timer);
    }
    takeSnapshot();
    setCountdown(null);
  }, [countdown, takeSnapshot]);

  const handleRetake = () => {
    setCapturedImage(null);
    onClear?.();
    if (activeTab === "CAMERA") void startCamera();
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";

    if (!file.type.startsWith("image/")) {
      setCameraError(t("invalidImageFile"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setCameraError(t("imageUploadFailed"));
        return;
      }
      setCapturedImage(reader.result);
      onCapture(reader.result);
      stopCamera();
    };
    reader.onerror = () => setCameraError(t("imageUploadFailed"));
    reader.readAsDataURL(file);
  };

  const switchMode = (mode: CaptureMode) => {
    if (mode === "UPLOAD") stopCamera();
    setCameraError(null);
    setActiveTab(mode);
    if (mode === "CAMERA") void startCamera();
  };

  return (
    <div className="flex w-full flex-col items-center">
      {!capturedImage && (
        <div className="mb-4 flex w-full max-w-xs gap-1 rounded-xl border border-border bg-muted p-1">
          <Button
            type="button"
            variant={activeTab === "CAMERA" ? "default" : "ghost"}
            className="h-9 flex-1"
            aria-pressed={activeTab === "CAMERA"}
            onClick={() => switchMode("CAMERA")}
          >
            <Camera aria-hidden="true" />
            {t("liveCamera")}
          </Button>
          <Button
            type="button"
            variant={activeTab === "UPLOAD" ? "default" : "ghost"}
            className="h-9 flex-1"
            aria-pressed={activeTab === "UPLOAD"}
            onClick={() => switchMode("UPLOAD")}
          >
            <Upload aria-hidden="true" />
            {t("uploadFile")}
          </Button>
        </div>
      )}

      <div className="relative flex h-64 w-64 items-center justify-center overflow-hidden rounded-3xl border border-border bg-card shadow-sm sm:h-72 sm:w-72">
        {isFlashing && (
          <div aria-hidden="true" className="absolute inset-0 z-40 animate-out bg-background fade-out duration-300" />
        )}

        {capturedImage ? (
          <div className="relative h-full w-full">
            <Image src={capturedImage} alt={t("visitorPortrait")} fill unoptimized className="object-cover" />
            <div className="absolute left-3 top-3">
              <StatusPill tone="success">{t("photoVerified")}</StatusPill>
            </div>
          </div>
        ) : activeTab === "CAMERA" ? (
          <div className="relative flex h-full w-full items-center justify-center bg-muted">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label={t("cameraPreview")}
              className={`h-full w-full object-cover ${facingMode === "user" ? "scale-x-[-1]" : ""} ${isCameraActive ? "opacity-100" : "opacity-0"}`}
            />
            {isStartingCamera && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background/90">
                <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
                <span className="text-sm font-medium text-foreground">{t("initializingCamera")}</span>
              </div>
            )}
            {!isCameraActive && !isStartingCamera && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center space-y-3 bg-muted p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Camera aria-hidden="true" className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{t("cameraAccessRequired")}</h3>
                  <p className="mt-1 max-w-[200px] text-xs text-muted-foreground">{t("cameraEnableDescription")}</p>
                </div>
                <Button type="button" onClick={() => void startCamera()}>{t("enableCamera")}</Button>
              </div>
            )}
            {isCameraActive && (
              <>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                  <div className="flex h-56 w-44 items-center justify-center rounded-[50%] border-2 border-dashed border-primary/60">
                    <span className="-translate-y-24 rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium text-foreground">
                      {t("alignFace")}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="absolute right-3 top-3 z-20 rounded-full"
                  onClick={() => void startCamera(facingMode === "user" ? "environment" : "user")}
                  aria-label={t("switchCamera")}
                  title={t("switchCamera")}
                >
                  <SwitchCamera aria-hidden="true" />
                </Button>
              </>
            )}
            {countdown !== null && countdown > 0 && (
              <div aria-live="assertive" className="absolute inset-0 z-30 flex items-center justify-center bg-background/60">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary text-4xl font-bold text-primary-foreground">
                  {countdown}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label={t("uploadPhoto")}
              onChange={handleFileUpload}
            />
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Upload aria-hidden="true" className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">{t("uploadPhoto")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("supportedImageTypes")}</p>
            <Button type="button" className="mt-3" onClick={() => fileInputRef.current?.click()}>
              {t("choosePhoto")}
            </Button>
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      </div>

      {capturedImage ? (
        <div className="mt-4">
          <Button type="button" variant="secondary" onClick={handleRetake}>
            <RefreshCw aria-hidden="true" />
            {t("retakePhoto")}
          </Button>
        </div>
      ) : activeTab === "CAMERA" && isCameraActive ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={takeSnapshot}>
            <Check aria-hidden="true" />
            {t("snapPhoto")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setCountdown(3)}
            disabled={countdown !== null}
            title={t("timerTitle")}
          >
            <Timer aria-hidden="true" />
            {t("timerLabel")}
          </Button>
          <Button type="button" variant="outline" onClick={stopCamera}>
            <X aria-hidden="true" />
            {t("cancel")}
          </Button>
        </div>
      ) : null}

      {cameraError && (
        <div role="alert" className="mt-3 flex max-w-sm items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-left text-sm text-warning">
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-2">
            <p className="font-semibold">{t("cameraNotice")}</p>
            <p>{cameraError}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void startCamera()}>
                <RefreshCw aria-hidden="true" />
                {t("retry")}
              </Button>
              <Button type="button" variant="link" size="sm" onClick={() => switchMode("UPLOAD")}>
                {t("uploadPhotoFile")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
