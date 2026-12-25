"use client";

import * as React from "react";
import { Globe, ImageIcon, RotateCcw, Upload, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { useLanguage } from "@/context/language-context";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DEFAULT_COVER = "/images/course-placeholder.png";

export interface CourseImagePickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
  disabled?: boolean;
  alt?: string;
}

export function CourseImagePicker({
  value,
  onChange,
  disabled = false,
  alt,
}: CourseImagePickerProps) {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"device" | "internet">("device");

  // Device upload state
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [devicePreviewUrl, setDevicePreviewUrl] = React.useState<string | null>(
    null,
  );
  const [uploading, setUploading] = React.useState(false);

  // Internet URL state
  const [remoteUrl, setRemoteUrl] = React.useState("");
  const [remotePreviewValid, setRemotePreviewValid] = React.useState(false);
  const [remoteChecked, setRemoteChecked] = React.useState(false);

  const [modalError, setModalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (devicePreviewUrl) URL.revokeObjectURL(devicePreviewUrl);
    };
  }, [devicePreviewUrl]);

  function openModal() {
    setModalError(null);
    setRemoteUrl(
      value && value !== DEFAULT_COVER && value.startsWith("http") ? value : "",
    );
    setRemotePreviewValid(false);
    setRemoteChecked(false);
    setOpen(true);
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    setModalError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setModalError(
        isEn
          ? "Unsupported format. Allowed: JPG, PNG, WEBP."
          : "صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG، PNG، WEBP.",
      );
      e.target.value = "";
      return;
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      setModalError(
        isEn
          ? "Image size must not exceed 5 MB."
          : "حجم الصورة يجب ألا يتجاوز 5 ميجابايت.",
      );
      e.target.value = "";
      return;
    }

    if (devicePreviewUrl) URL.revokeObjectURL(devicePreviewUrl);
    setSelectedFile(file);
    setDevicePreviewUrl(URL.createObjectURL(file));
  }

  async function handleConfirmDevice() {
    if (!selectedFile || uploading) return;
    setUploading(true);
    setModalError(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/upload/image", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.data?.url) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to upload image." : "تعذر رفع الصورة."),
        );
      }
      onChange(data.data.url);
      setSelectedFile(null);
      setDevicePreviewUrl(null);
      setOpen(false);
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to upload image."
            : "تعذر رفع الصورة.",
      );
    } finally {
      setUploading(false);
    }
  }

  function isValidHttpUrl(raw: string): boolean {
    try {
      const u = new URL(raw.trim());
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }

  function handleConfirmRemote() {
    const trimmed = remoteUrl.trim();
    if (!isValidHttpUrl(trimmed) || !remotePreviewValid) {
      setModalError(
        isEn
          ? "Please enter a valid image URL and wait for preview verification."
          : "يرجى إدخال رابط صورة صالح والتحقق من ظهور المعاينة.",
      );
      return;
    }
    onChange(trimmed);
    setOpen(false);
  }

  return (
    <div className="space-y-3">
      <div className="aspect-[16/9] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-hover)]">
        <img
          src={value.trim() || DEFAULT_COVER}
          alt={alt || (isEn ? "Course cover" : "صورة الدورة")}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          onClick={openModal}
          disabled={disabled}
          className="flex-1 gap-1.5"
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          <span>{isEn ? "Choose Image" : "اختيار صورة"}</span>
        </Button>

        {value !== DEFAULT_COVER && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(DEFAULT_COVER)}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? "Remove" : "إزالة"}</span>
          </Button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? "Choose Course Image" : "اختيار صورة الدورة"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                {isEn ? "Choose Course Image" : "اختيار صورة الدورة"}
              </h3>
              <button
                type="button"
                onClick={() => !uploading && setOpen(false)}
                className="rounded-lg p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-elevated)]"
                aria-label={isEn ? "Close" : "إغلاق"}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/50 p-1">
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setTab("device");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  tab === "device"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "From Device" : "من الجهاز"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setTab("internet");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  tab === "internet"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "From Internet" : "من الإنترنت"}</span>
              </button>
            </div>

            {modalError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500"
              >
                {modalError}
              </p>
            )}

            {tab === "device" ? (
              <div className="mt-4 space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)]/40 p-5 text-center">
                  {devicePreviewUrl ? (
                    <img
                      src={devicePreviewUrl}
                      alt={isEn ? "Selected preview" : "معاينة الصورة"}
                      className="aspect-[16/9] w-full rounded-lg object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-10 w-10 text-[var(--color-text-muted)]" />
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="gap-1.5"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {selectedFile
                        ? isEn
                          ? "Change Image"
                          : "تغيير الصورة"
                        : isEn
                          ? "Browse Files (JPG, PNG, WEBP)"
                          : "تصفح الجهاز (JPG، PNG، WEBP)"}
                    </span>
                  </Button>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    {isEn
                      ? "Max file size: 5 MB"
                      : "الحد الأقصى لحجم الصورة: 5 ميجابايت"}
                  </p>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpen(false)}
                    disabled={uploading}
                  >
                    {isEn ? "Cancel" : "إلغاء"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmDevice}
                    disabled={!selectedFile || uploading}
                    isLoading={uploading}
                  >
                    {uploading
                      ? isEn
                        ? "Uploading..."
                        : "جارٍ الرفع..."
                      : isEn
                        ? "Save & Apply"
                        : "اعتماد وحفظ الصورة"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    {isEn ? "Image URL (https://...)" : "رابط الصورة المباشر"}
                  </label>
                  <Input
                    value={remoteUrl}
                    onChange={(e) => {
                      setRemoteUrl(e.target.value);
                      setRemotePreviewValid(false);
                      setRemoteChecked(false);
                      setModalError(null);
                    }}
                    placeholder="https://example.com/course-cover.jpg"
                    dir="ltr"
                    className="text-left"
                  />
                </div>

                {isValidHttpUrl(remoteUrl) && (
                  <div className="aspect-[16/9] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40">
                    <img
                      src={remoteUrl.trim()}
                      alt={isEn ? "URL preview" : "معاينة الرابط"}
                      className="h-full w-full object-cover"
                      onLoad={() => {
                        setRemotePreviewValid(true);
                        setRemoteChecked(true);
                        setModalError(null);
                      }}
                      onError={() => {
                        setRemotePreviewValid(false);
                        setRemoteChecked(true);
                        setModalError(
                          isEn
                            ? "Could not load a valid image from this URL."
                            : "تعذر تحميل صورة صالحة من هذا الرابط.",
                        );
                      }}
                    />
                  </div>
                )}

                {remoteChecked && remotePreviewValid && (
                  <p className="text-xs text-emerald-500">
                    {isEn
                      ? "Image URL verified successfully."
                      : "تم التحقق من صلاحية الصورة بنجاح."}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOpen(false)}
                  >
                    {isEn ? "Cancel" : "إلغاء"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmRemote}
                    disabled={!remotePreviewValid}
                  >
                    {isEn ? "Apply Image" : "اعتماد الصورة"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
