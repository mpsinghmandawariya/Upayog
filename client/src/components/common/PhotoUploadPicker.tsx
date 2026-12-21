import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService } from "@/services/workspaceService";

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
  labelEn = "Add Photo",
  labelHi = "फोटो जोड़ें"
}: PhotoUploadPickerProps) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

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
      } else {
        onChange(uploadedUrls.slice(0, 1));
      }
      toast.success(t("Photo uploaded!", "फोटो अपलोड हो गई!"));
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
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
        capture="environment"
        multiple={multiple}
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        {value.map((url, idx) => (
          <div
            key={`${url}-${idx}`}
            className="relative h-16 w-16 overflow-hidden rounded-2xl border bg-muted shadow-xs"
          >
            <img src={url} alt="Uploaded item" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => removeAt(idx)}
              aria-label="Remove photo"
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="h-16 rounded-2xl border-dashed border-primary/50 bg-primary/5 px-4 text-xs font-semibold text-primary hover:bg-primary/10 gap-2"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : multiple ? (
            <ImagePlus className="h-4 w-4" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          <span>{uploading ? t("Uploading...", "अपलोड हो रही है...") : t(labelEn, labelHi)}</span>
        </Button>
      </div>
    </div>
  );
}
