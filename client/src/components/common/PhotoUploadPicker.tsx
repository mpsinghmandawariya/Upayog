import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Loader2, RefreshCw, RotateCcw, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService } from "@/services/workspaceService";
import { resolveAssetUrl } from "@/utils/cdn";

interface PhotoUploadPickerProps {
  value: string[];
  onChange: (urls: string[]) => void;
  entityType: string;
  multiple?: boolean;
  labelEn?: string;
  labelHi?: string;
}

export function PhotoUploadPicker({
  value,
  onChange,
  entityType,
  multiple = false,
  labelEn = "Item Photo",
  labelHi = "सामान की फोटो"
}: PhotoUploadPickerProps) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [uploading, setUploading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [startingCamera, setStartingCamera] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCameraStream();
      setCameraError(null);
      setStartingCamera(true);
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            t(
              "Live camera is not supported in this browser. Pick a photo file instead.",
              "इस ब्राउज़र में लाइव कैमरा उपलब्ध नहीं है। कृपया फ़ाइल से फोटो चुनें।"
            )
          );
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : t("Could not access camera", "कैमरा चालू नहीं हो सका");
        setCameraError(msg);
      } finally {
        setStartingCamera(false);
      }
    },
    [stopCameraStream, t]
  );

  useEffect(() => {
    if (!cameraOpen || capturedPreviewUrl) {
      return;
    }
    void startCamera(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [cameraOpen, facingMode, capturedPreviewUrl, startCamera, stopCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const appendUrl = (url: string) => {
    if (multiple) {
      onChange([...value, url]);
    } else {
      onChange([url]);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const selected = multiple ? Array.from(files).slice(0, 4) : [files[0]];
      const uploadedUrls: string[] = [];
      for (const file of selected) {
        if (!file) continue;
        const att = await workspaceService.uploadPhoto(file, entityType);
        uploadedUrls.push(att.url);
      }
      if (multiple) {
        onChange([...value, ...uploadedUrls]);
      } else if (uploadedUrls[0]) {
        onChange([uploadedUrls[0]]);
      }
      toast.success(t("Photo uploaded!", "फोटो अपलोड हो गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      toast.error(t("Camera is still loading, wait a second", "कैमरा अभी शुरू हो रहा है"));
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setCapturedPreviewUrl(dataUrl);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          setCapturedBlob(blob);
        }
      },
      "image/jpeg",
      0.9
    );
    stopCameraStream();
  };

  const handleConfirmCaptured = async () => {
    if (!capturedBlob) return;
    setUploading(true);
    try {
      const file = new File([capturedBlob], `camera-${Date.now()}.jpg`, {
        type: "image/jpeg"
      });
      const att = await workspaceService.uploadPhoto(file, entityType);
      appendUrl(att.url);
      setCapturedPreviewUrl(null);
      setCapturedBlob(null);
      setCameraOpen(false);
      toast.success(t("Camera photo saved!", "कैमरा फोटो सेव हो गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleCloseCamera = (open: boolean) => {
    if (!open) {
      stopCameraStream();
      setCapturedPreviewUrl(null);
      setCapturedBlob(null);
      setCameraError(null);
    }
    setCameraOpen(open);
  };

  const removeAt = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">{t(labelEn, labelHi)}</Label>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        {value.map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            className="relative h-16 w-16 overflow-hidden rounded-2xl border bg-muted shadow-sm"
          >
            <img src={resolveAssetUrl(url)} alt="Uploaded item" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => removeAt(idx)}
              aria-label="Remove photo"
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        {/* Live Camera Capture Button */}
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => setCameraOpen(true)}
          className="h-16 rounded-2xl border-dashed border-primary/60 bg-primary/8 px-3.5 text-xs font-bold text-primary hover:bg-primary/15 gap-2"
        >
          <Camera className="h-4 w-4" />
          <span>{t("Camera Capture", "कैमरा फोटो")}</span>
        </Button>

        {/* Gallery / Computer Upload Button */}
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="h-16 rounded-2xl border-dashed px-3.5 text-xs font-semibold hover:bg-muted/60 gap-2"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          <span>{uploading ? t("Uploading...", "अपलोड...") : t("Upload File", "गैलरी / फ़ाइल")}</span>
        </Button>
      </div>

      {/* Interactive Live Camera Capture Dialog */}
      <Dialog open={cameraOpen} onOpenChange={handleCloseCamera}>
        <DialogContent className="max-w-md rounded-3xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Camera className="h-5 w-5 text-primary" />
              {t("Take Photo with Camera", "कैमरे से फोटो खींचें")}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t(
                "Point your camera at the item, property, or gold and click Capture.",
                "सामान, मकान या सोने की ओर कैमरा करें और 'फोटो खींचें' दबाएं।"
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {cameraError ? (
              <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-xs text-amber-900">
                <p className="font-semibold">{cameraError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-10 rounded-xl bg-white gap-1.5"
                  onClick={() => {
                    handleCloseCamera(false);
                    inputRef.current?.click();
                  }}
                >
                  <Upload className="h-4 w-4" />
                  {t("Choose Photo from Files Instead", "फ़ाइल या गैलरी से फोटो चुनें")}
                </Button>
              </div>
            ) : capturedPreviewUrl ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-2xl border bg-black">
                  <img
                    src={capturedPreviewUrl}
                    alt="Captured snapshot"
                    className="max-h-72 w-full object-contain"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-2xl gap-1.5"
                    onClick={() => {
                      setCapturedPreviewUrl(null);
                      setCapturedBlob(null);
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                    {t("Retake", "दोबारा लें")}
                  </Button>
                  <Button
                    type="button"
                    disabled={uploading}
                    className="h-11 rounded-2xl font-bold gap-1.5"
                    onClick={() => void handleConfirmCaptured()}
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    {uploading ? t("Saving...", "अपलोड...") : t("Save Photo", "फोटो सेव करें")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl border bg-black">
                  {startingCamera ? (
                    <div className="flex flex-col items-center gap-2 text-xs text-white/80">
                      <Loader2 className="h-6 w-6 animate-spin" />
                      <span>{t("Opening camera...", "कैमरा खुल रहा है...")}</span>
                    </div>
                  ) : null}
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="max-h-72 w-full object-cover"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-2xl px-3.5 gap-1.5"
                    onClick={() =>
                      setFacingMode((m) => (m === "environment" ? "user" : "environment"))
                    }
                  >
                    <RefreshCw className="h-4 w-4" />
                    {t("Flip", "पलटें")}
                  </Button>
                  <Button
                    type="button"
                    disabled={startingCamera}
                    className="h-11 flex-1 rounded-2xl text-sm font-bold gap-2"
                    onClick={handleSnap}
                  >
                    <Camera className="h-4 w-4" />
                    {t("Capture Photo", "फोटो खींचें")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
