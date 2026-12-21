"use client";

import { useEffect } from "react";
import { Camera, Layers, ReceiptText, ScanLine, X } from "lucide-react";

const guidePoints = [
  {
    icon: Camera,
    label: "Shoot close-up & clear",
    detail: "Focus on the damaged area in good lighting with minimal glare.",
  },
  {
    icon: Layers,
    label: "One photo per damage area",
    detail: "Avoid uploading the same damage twice to prevent duplicate cost counts.",
  },
  {
    icon: ScanLine,
    label: "Exterior only (6 types)",
    detail: "Detects dents, scratches, cracks, shattered glass, broken lamps, and flat tires.",
  },
  {
    icon: ReceiptText,
    label: "Estimate only",
    detail: "Shown repair costs are initial estimates, not final workshop quotes.",
  },
];

type PhotoGuideModalProps = {
  open: boolean;
  dontShowAgain: boolean;
  onDontShowAgainChange: (checked: boolean) => void;
  onClose: () => void;
};

export default function PhotoGuideModal({
  open,
  dontShowAgain,
  onDontShowAgainChange,
  onClose,
}: PhotoGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#121214] p-5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
              Before you upload
            </p>
            <h2 id="photo-guide-title" className="mt-1 text-lg font-semibold tracking-tight text-white">
              Quick Photo Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo guide"
            className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 text-white/60 transition hover:border-white/35 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>

        <ul className="mt-4 space-y-2.5">
          {guidePoints.map(({ icon: Icon, label, detail }) => (
            <li
              key={label}
              className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/80">
                <Icon size={14} />
              </span>
              <p className="text-xs leading-5 text-white/65">
                <span className="font-medium text-white">{label}</span> — {detail}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col gap-3.5 border-t border-white/10 pt-4">
          <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-white/65 transition hover:text-white/85">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              className="size-3.5 cursor-pointer rounded border-white/25 bg-[#151517] accent-white"
            />
            <span>Don&apos;t show this again</span>
          </label>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-full items-center justify-center rounded-full bg-white text-xs font-semibold text-black transition hover:bg-white/85"
          >
            Got it, let&apos;s start
          </button>
        </div>
      </div>
    </div>
  );
}

