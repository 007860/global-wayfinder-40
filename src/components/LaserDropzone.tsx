import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, FolderOpen, FileCheck2, RotateCcw, X } from "lucide-react";

type Props = {
  label: string;
  accept?: string;
  onFile?: (file: File | null) => void;
};

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Document picker with instructions, camera capture and file upload.
 * The chosen file is actually read in the browser (preview + type/size
 * check) and is NOT uploaded to our server by this form — the consultant
 * asks for the copy on WhatsApp. Authenticity is checked separately via
 * the ICAO MRZ check digits in LeadForm. (Audit E-C2, user instruction
 * 14 Dec 2026: keep upload, add instructions + camera/file options.)
 */
export function LaserDropzone({
  label,
  accept = "image/*,application/pdf",
  onFile,
}: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handleFile = useCallback(
    async (f: File | null) => {
      setError(null);
      if (!f) {
        setFile(null);
        setPreview(null);
        onFile?.(null);
        return;
      }
      const okType = f.type.startsWith("image/") || f.type === "application/pdf";
      if (!okType) {
        setError("Please choose a photo (JPG/PNG) or PDF of the document.");
        return;
      }
      if (f.size > MAX_BYTES) {
        setError("File is larger than 10 MB — please send a smaller, clear photo.");
        return;
      }
      try {
        const buf = await f.arrayBuffer();
        if (buf.byteLength === 0) throw new Error("empty");
      } catch {
        setError("That file could not be read — please choose it again.");
        return;
      }
      setFile(f);
      setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
      onFile?.(f);
    },
    [onFile],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void handleFile(f);
  };

  const btnClass =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90";

  return (
    <div className="mt-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`relative select-none overflow-hidden rounded-md border transition-colors
          ${dragOver
            ? "border-[#16894f] bg-[#eef7f0]"
            : "border-dashed border-input bg-background"}`}
        style={{ minHeight: 128 }}
      >
        <div className="relative px-5 py-5">
          <p className="text-sm font-semibold text-foreground/90">{label}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-muted-foreground">
            <li>Upload the <strong>front page of your passport (the bio-data page with your photo)</strong> — the page showing your photo, name and passport number.</li>
            <li>The full page must be visible, with no corners cut off.</li>
            <li>The photo must be clear, not blurred, and free of glare.</li>
            <li>The <strong>two MRZ lines</strong> at the bottom of the page (starting with P&lt;PAK…) must be clearly readable.</li>
          </ul>

          {file ? (
            <div className="mt-4 text-center">
              {preview ? (
                <img src={preview} alt="Document preview" className="mx-auto mb-2 max-h-40 rounded object-contain" />
              ) : (
                <FileCheck2 className="mx-auto size-6 text-[#16894f] mb-2" />
              )}
              <p className="font-mono text-sm text-[#14532d] truncate max-w-full">{file.name}</p>
              <p className="text-[11px] text-muted-foreground mt-1">
                File read in your browser ({Math.max(1, Math.round(file.size / 1024))} KB). It is not uploaded
                here — our consultant will ask for the copy on WhatsApp. Check the preview: full page visible,
                MRZ lines readable?
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className={`${btnClass} bg-gold-gradient text-[var(--midnight)]`}
                >
                  <RotateCcw className="size-4" /> Retake Photo
                </button>
                <button
                  type="button"
                  onClick={() => void handleFile(null)}
                  className={`${btnClass} border border-input text-muted-foreground`}
                >
                  <X className="size-4" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className={`${btnClass} bg-gold-gradient text-[var(--midnight)]`}
              >
                <Camera className="size-4" /> Take Photo
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`${btnClass} border border-input text-foreground`}
              >
                <FolderOpen className="size-4" /> Upload File
              </button>
            </div>
          )}
        </div>
        {/* Camera: opens phone rear camera directly */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
        />
        {/* File picker: gallery / files, image or PDF */}
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
        />
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
