import { useCallback, useRef, useState } from "react";
import { UploadCloud, FileCheck2, X } from "lucide-react";

type Props = {
  label: string;
  accept?: string;
  onFile?: (file: File | null) => void;
};

export function LaserDropzone({
  label,
  accept = "image/*,application/pdf",
  onFile,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(
    (f: File | null) => {
      setFile(f);
      onFile?.(f);
      if (f) {
        setScanning(true);
        window.setTimeout(() => setScanning(false), 2200);
      }
    },
    [onFile],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const active = dragOver || scanning;

  return (
    <div className="mt-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        className={`relative overflow-hidden rounded-xl border cursor-pointer transition-colors select-none
          ${active
            ? "border-gold/60 bg-gold/[0.06]"
            : "border-dashed border-white/15 bg-white/[0.03] hover:border-gold/50 hover:bg-gold/[0.04]"}`}
        style={{ minHeight: 128 }}
      >
        {/* corner brackets */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-4 h-4 border-t border-l border-gold/70" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-4 h-4 border-t border-r border-gold/70" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-4 h-4 border-b border-l border-gold/70" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-4 h-4 border-b border-r border-gold/70" />

        {/* Laser scan line */}
        {active && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 right-0 h-[3px] laser-line"
            style={{
              background:
                "linear-gradient(90deg, transparent, #D97706 20%, #F59E0B 50%, #D97706 80%, transparent)",
              boxShadow:
                "0 0 14px 2px rgba(245,158,11,0.75), 0 0 40px 6px rgba(217,119,6,0.35)",
            }}
          />
        )}

        {/* Grid overlay */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(245,158,11,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(245,158,11,0.6) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative flex flex-col items-center justify-center px-5 py-6 text-center">
          {file ? (
            <>
              <FileCheck2 className="size-6 text-gold mb-2" />
              <p className="font-mono text-sm text-foreground truncate max-w-full">
                {file.name}
              </p>
              <p className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase mt-1">
                {scanning ? "Biometric Scan In Progress" : "Scan Complete · Ready"}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFile(null);
                }}
                className="mt-3 inline-flex items-center gap-1 min-h-10 px-3 text-xs font-mono uppercase tracking-widest text-muted-foreground hover:text-gold"
              >
                <X className="size-3" /> Remove
              </button>
            </>
          ) : (
            <>
              <UploadCloud className="size-6 mb-2 text-gold" />
              <p className="text-[15px] font-semibold text-foreground">{label}</p>
              <p className="font-mono text-xs tracking-[0.2em] uppercase text-muted-foreground mt-1">
                Drop file · initiate laser scan
              </p>
            </>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <style>{`
        @keyframes laser-sweep {
          0%   { top: 0%;   opacity: 0.2; }
          10%  { opacity: 1; }
          90%  { opacity: 1; }
          100% { top: 100%; opacity: 0.2; }
        }
        .laser-line {
          animation: laser-sweep 1.6s cubic-bezier(0.45, 0, 0.55, 1) infinite;
        }
      `}</style>
    </div>
  );
}
