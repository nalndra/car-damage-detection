"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { jsPDF } from "jspdf";
import {
  ArrowLeft, Box, Check, ChevronDown, ChevronLeft, CircleHelp, Download, Eye, EyeOff, ImagePlus,
  Loader2, Minus, Plus, RotateCcw, ScanLine, Trash2, Upload,
} from "lucide-react";
import type { AnalysisResult, Detection, PricingSource } from "../types";
import PhotoGuideModal from "./photo-guide-modal";

const PHOTO_GUIDE_STORAGE_KEY = "carscope.hidePhotoGuide";

const subscribeStorage = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

const getHiddenPhotoGuideSnapshot = () => {
  try {
    return window.localStorage.getItem(PHOTO_GUIDE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

const getHiddenPhotoGuideServerSnapshot = () => true;

const classColors: Record<string, string> = {
  dent: "#f2b84b",
  scratch: "#47d7c3",
  crack: "#ff7185",
  "glass shatter": "#b69cff",
  "lamp broken": "#ff9d66",
  "tire flat": "#68b9ff",
};

const vehicleSegments = [
  { id: "compact", label: "Compact / City Car / Hatchback" },
  { id: "mpv_sedan", label: "MPV / Sedan" },
  { id: "suv", label: "SUV" },
  { id: "premium", label: "Premium / Mewah" },
];

const workshopOptions = [
  { id: "general", label: "General Body Repair Workshop (Bengkel Umum)" },
  { id: "authorized", label: "Authorized Dealership Workshop (Bengkel Resmi)" },
];

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

const formatCostRange = (min: number, max: number, openEndedMax?: boolean) =>
  `${formatRupiah(min)} – ${formatRupiah(max)}${openEndedMax ? "+" : ""}`;

export default function InspectPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [vehicleSegment, setVehicleSegment] = useState("compact");
  const [workshop, setWorkshop] = useState("general");
  const [confidence, setConfidence] = useState(0.25);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedDetection, setSelectedDetection] = useState<string | null>(null);
  const [hoveredDetection, setHoveredDetection] = useState<string | null>(null);
  const [showBoxes, setShowBoxes] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pointerFocus, setPointerFocus] = useState({ x: 0.5, y: 0.5 });
  const [manualPan, setManualPan] = useState({ x: 0, y: 0 });
  const [isPanningImage, setIsPanningImage] = useState(false);
  const [setupWidth, setSetupWidth] = useState(300);
  const [resultsWidth, setResultsWidth] = useState(320);
  const [resizeTarget, setResizeTarget] = useState<"setup" | "results" | null>(null);
  const resizeStartRef = useRef<{ target: "setup" | "results"; pointerX: number; width: number } | null>(null);
  const imagePanStartRef = useRef<{ pointerX: number; pointerY: number; panX: number; panY: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const storedGuideHidden = useSyncExternalStore(
    subscribeStorage,
    getHiddenPhotoGuideSnapshot,
    getHiddenPhotoGuideServerSnapshot,
  );
  const [guideOverride, setGuideOverride] = useState<boolean | null>(null);
  const [dontShowDraft, setDontShowDraft] = useState<boolean | null>(null);

  const guideOpen = guideOverride ?? !storedGuideHidden;
  const dontShowGuideAgain = dontShowDraft ?? storedGuideHidden;

  const handleCloseGuide = useCallback(() => {
    try {
      if (dontShowGuideAgain) {
        window.localStorage.setItem(PHOTO_GUIDE_STORAGE_KEY, "true");
      } else {
        window.localStorage.removeItem(PHOTO_GUIDE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
    setGuideOverride(false);
  }, [dontShowGuideAgain]);

  const viewerRef = useRef<HTMLDivElement>(null);
  const imageStageRef = useRef<HTMLDivElement>(null);
  const activeResult = result?.images[activeImage] ?? null;
  const activePreview = previews[activeImage] ?? null;
  const focusedDetection = hoveredDetection ?? selectedDetection;
  const workspaceStyle = {
    "--setup-width": `${setupWidth}px`,
    "--results-width": `${resultsWidth}px`,
  } as CSSProperties;

  const addFiles = (incoming: FileList | File[]) => {
    const accepted = Array.from(incoming).filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    if (!accepted.length) {
      setError("Only JPG, PNG, or WebP images are supported.");
      return;
    }
    if (accepted.some((file) => file.size > 15 * 1024 * 1024)) {
      setError("Each image must be smaller than 15 MB.");
      return;
    }
    setError("");
    const combined = [...files, ...accepted].slice(0, 8);
    setFiles(combined);
    setPreviews(combined.map((file) => URL.createObjectURL(file)));
  };

  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setPreviews((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setActiveImage(0);
  };

  const runAnalysis = async () => {
    if (!files.length) {
      setError("Upload at least one vehicle image to start.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setSelectedDetection(null);

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    formData.append("confidence", String(confidence));
    formData.append("vehicle_segment", vehicleSegment);
    formData.append("workshop", workshop);

    try {
      const response = await fetch("/api/infer", { method: "POST", body: formData });
      const responseText = await response.text();
      let body: unknown;
      try {
        body = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Inference service returned a non-JSON response (HTTP ${response.status}). Check the backend service and its URL.`,
        );
      }

      if (!response.ok) {
        const detail =
          typeof body === "object" &&
          body !== null &&
          "detail" in body &&
          typeof body.detail === "string"
            ? body.detail
            : `Inference failed (HTTP ${response.status}).`;
        throw new Error(detail);
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("images" in body) ||
        !Array.isArray(body.images)
      ) {
        throw new Error("Inference service returned an unexpected response. Check the backend version and logs.");
      }

      const analysis = body as AnalysisResult;
      analysis.images.forEach((image) => {
        image.detections.forEach((detection) => {
          detection.repair.sources ??= [];
        });
      });

      setResult(analysis);
      setActiveImage(0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Inference failed.");
    } finally {
      setLoading(false);
    }
  };

  const updatePointerFocus = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom <= 1 || event.pointerType !== "mouse" || !viewerRef.current) return;
    const bounds = viewerRef.current.getBoundingClientRect();
    setPointerFocus({
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
    });
  };

  const updateZoom = (nextZoom: number) => {
    const clampedZoom = Math.max(0.5, Math.min(3, nextZoom));
    setZoom(clampedZoom);
    if (clampedZoom >= 1) {
      setManualPan({ x: 0, y: 0 });
      return;
    }

    const bounds = imageStageRef.current?.getBoundingClientRect();
    if (bounds) {
      const maxX = ((1 - clampedZoom) * bounds.width) / 2;
      const maxY = ((1 - clampedZoom) * bounds.height) / 2;
      setManualPan((current) => ({
        x: Math.max(-maxX, Math.min(maxX, current.x)),
        y: Math.max(-maxY, Math.min(maxY, current.y)),
      }));
    }
  };

  const startImagePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom >= 1 || event.button !== 0 || event.pointerType !== "mouse") return;
    if (event.target instanceof Element && event.target.closest("button")) return;
    const bounds = imageStageRef.current?.getBoundingClientRect();
    if (!bounds) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    imagePanStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: manualPan.x,
      panY: manualPan.y,
    };
    setIsPanningImage(true);
  };

  const updateViewerPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = imagePanStartRef.current;
    const bounds = imageStageRef.current?.getBoundingClientRect();
    if (zoom < 1 && start && bounds) {
      const maxX = ((1 - zoom) * bounds.width) / 2;
      const maxY = ((1 - zoom) * bounds.height) / 2;
      setManualPan({
        x: Math.max(-maxX, Math.min(maxX, start.panX + event.clientX - start.pointerX)),
        y: Math.max(-maxY, Math.min(maxY, start.panY + event.clientY - start.pointerY)),
      });
      return;
    }
    updatePointerFocus(event);
  };

  const finishImagePan = () => {
    imagePanStartRef.current = null;
    setIsPanningImage(false);
  };

  const focusPanX = Math.max(-((zoom - 1) * 50), Math.min(((zoom - 1) * 50), (0.5 - pointerFocus.x) * (zoom - 1) * 100));
  const focusPanY = Math.max(-((zoom - 1) * 50), Math.min(((zoom - 1) * 50), (0.5 - pointerFocus.y) * (zoom - 1) * 100));
  const panTransform = zoom < 1
    ? `translate(${manualPan.x}px, ${manualPan.y}px)`
    : `translate(${focusPanX}%, ${focusPanY}%)`;

  const detections = useMemo(() => result?.images.flatMap((image) => image.detections) ?? [], [result]);

  const costSummary = useMemo(() => {
    type CostBreakdownItem = {
      category: string;
      count: number;
      billableUnits: number;
      available: boolean;
      minimum: number | null;
      maximum: number | null;
      openEndedMax: boolean;
      method: string;
      unit: string | null;
      scopeNote: string;
      reason: string;
      sources: PricingSource[];
    };
    if (!result) {
      return {
        hasEstimate: false,
        totalMin: 0,
        totalMax: 0,
        hasOpenEndedMax: false,
        unavailableCategories: [] as string[],
        breakdown: [] as CostBreakdownItem[],
      };
    }
    const breakdown = new Map<string, CostBreakdownItem>();

    result.images.forEach((image) => {
      const perImage = new Map<string, Detection>();
      image.detections.forEach((detection) => {
        const existing = perImage.get(detection.className);
        if (
          !existing ||
          (
            detection.repair.maximum !== null &&
            (existing.repair.maximum === null || detection.repair.maximum > existing.repair.maximum)
          )
        ) {
          perImage.set(detection.className, detection);
        }
      });
      perImage.forEach((detection) => {
        const count = image.detections.filter((item) => item.className === detection.className).length;
        const current = breakdown.get(detection.className);
        const hasRange = detection.repair.available && detection.repair.minimum !== null && detection.repair.maximum !== null;
        if (current) {
          current.count += count;
          current.billableUnits += 1;
          if (hasRange && detection.repair.minimum !== null && detection.repair.maximum !== null) {
            current.available = true;
            current.minimum = (current.minimum ?? 0) + detection.repair.minimum;
            current.maximum = (current.maximum ?? 0) + detection.repair.maximum;
            current.openEndedMax = current.openEndedMax || Boolean(detection.repair.openEndedMax);
          }
          current.sources = Array.from(new Map(
            [...current.sources, ...(detection.repair.sources ?? [])].map((source) => [source.url, source]),
          ).values());
        } else {
          breakdown.set(detection.className, {
            category: detection.className,
            count,
            billableUnits: 1,
            available: hasRange,
            minimum: hasRange ? detection.repair.minimum : null,
            maximum: hasRange ? detection.repair.maximum : null,
            openEndedMax: hasRange ? Boolean(detection.repair.openEndedMax) : false,
            method: detection.repair.method,
            unit: detection.repair.unit,
            scopeNote: detection.repair.scopeNote ?? "",
            reason: detection.repair.reason,
            sources: detection.repair.sources ?? [],
          });
        }
      });
    });

    const items = Array.from(breakdown.values());
    const availableItems = items.filter((item) => item.available && item.minimum !== null && item.maximum !== null);
    const totalMin = availableItems.reduce((sum, item) => sum + (item.minimum ?? 0), 0);
    const totalMax = availableItems.reduce((sum, item) => sum + (item.maximum ?? 0), 0);
    const hasOpenEndedMax = availableItems.some((item) => item.openEndedMax);
    const unavailableCategories = items.filter((item) => !item.available).map((item) => item.category);

    return {
      hasEstimate: availableItems.length > 0,
      totalMin,
      totalMax,
      hasOpenEndedMax,
      unavailableCategories,
      breakdown: items,
    };
  }, [result]);

  const exportPdf = async () => {
    if (!result) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("CarScope Inspection Report", 14, 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Inspection date: ${new Date().toLocaleDateString("id-ID")}`, 14, 27);
    doc.text(`Vehicle segment: ${result.vehicleSegmentLabel ?? result.vehicleSegment}`, 14, 34);
    doc.text(`Workshop preference: ${result.workshopLabel ?? result.workshop}`, 14, 41);
    doc.text(`Model: ${result.model} / ${result.modelFile} / confidence ${result.confidence}`, 14, 48);

    let y = 58;
    const tableX = 14;
    const tableWidth = 182;
    const pageBottom = 282;
    const drawTable = (title: string, headers: string[], rows: string[][], widths: number[]) => {
      if (y + 18 > pageBottom) {
        doc.addPage();
        y = 18;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(24, 32, 45);
      doc.text(title, tableX, y);
      y += 7;

      const drawHeader = () => {
        let x = tableX;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(255, 255, 255);
        headers.forEach((header, index) => {
          doc.setFillColor(30, 41, 59);
          doc.setDrawColor(30, 41, 59);
          doc.rect(x, y, widths[index], 9, "FD");
          doc.text(header, x + 2, y + 5.8);
          x += widths[index];
        });
        y += 9;
      };

      drawHeader();
      rows.forEach((row, rowIndex) => {
        const cells = row.map((value, index) => doc.splitTextToSize(value, widths[index] - 4));
        const lineCount = Math.max(...cells.map((cell) => cell.length));
        const rowHeight = Math.max(9, lineCount * 3.4 + 4);
        if (y + rowHeight > pageBottom) {
          doc.addPage();
          y = 18;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9);
          doc.setTextColor(71, 85, 105);
          doc.text(`${title} (continued)`, tableX, y);
          y += 7;
          drawHeader();
        }

        let x = tableX;
        cells.forEach((cell, index) => {
          doc.setFillColor(rowIndex % 2 === 0 ? 255 : 247, rowIndex % 2 === 0 ? 255 : 249, rowIndex % 2 === 0 ? 255 : 252);
          doc.setDrawColor(226, 232, 240);
          doc.rect(x, y, widths[index], rowHeight, "FD");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7);
          doc.setTextColor(51, 65, 85);
          doc.text(cell, x + 2, y + 4.8);
          x += widths[index];
        });
        y += rowHeight;
      });
      y += 5;
    };

    const detectionRows = result.images.flatMap((image) =>
      image.detections.length
        ? image.detections.map((detection) => [
            image.name,
            detection.className,
            `${Math.round(detection.confidence * 100)}%`,
            detection.box.map(Math.round).join(", "),
            `${detection.areaPercent}%`,
          ])
        : [[image.name, "No damage detected", "—", "—", "—"]],
    );
    drawTable(
      `Detection analysis · ${detections.length} detections`,
      ["Image", "Damage", "Confidence", "Bounding box (px)", "Area proxy"],
      detectionRows,
      [44, 32, 23, 48, 35],
    );

    const costRows = costSummary.breakdown.length
      ? costSummary.breakdown.map((item) => [
          item.category,
          `${item.count}${item.billableUnits > 1 ? ` (${item.billableUnits} img)` : ""}`,
          item.scopeNote ? `${item.method} — ${item.scopeNote}` : item.method,
          item.available && item.minimum !== null && item.maximum !== null
            ? `${formatCostRange(item.minimum, item.maximum, item.openEndedMax)} (${item.unit})`
            : `Belum tersedia — ${item.reason}`,
        ])
      : [["No damage", "0", "No repair estimate", "—"]];
    drawTable(
      "Indicative repair cost breakdown",
      ["Damage", "Detections", "Repair method & scope", "Indicative range"],
      costRows,
      [30, 22, 66, 64],
    );

    const pricingSources = Array.from(new Map(
      costSummary.breakdown.flatMap((item) => item.sources).map((source) => [source.url, source]),
    ).values());
    if (pricingSources.length) {
      drawTable(
        "Pricing references",
        ["Publisher", "Reference", "Scope / notes", "URL"],
        pricingSources.map((source) => [source.publisher, source.title, source.notes, source.url]),
        [28, 48, 62, 44],
      );
    }

    if (y + 24 > pageBottom) {
      doc.addPage();
      y = 18;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(24, 32, 45);
    const totalLine = costSummary.hasEstimate
      ? `Estimasi total indikatif: ${formatCostRange(costSummary.totalMin, costSummary.totalMax, costSummary.hasOpenEndedMax)}`
      : detections.length
        ? "Estimasi total indikatif: Belum tersedia"
        : "Tidak ada kerusakan terdeteksi";
    doc.text(totalLine, tableX, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const aggregationNote = costSummary.unavailableCategories.length
      ? `Aturan agregasi: maks. 1 estimasi per kategori per gambar (dijumlahkan lintas gambar). Kategori belum tersedia tarifnya: ${costSummary.unavailableCategories.join(", ")}.`
      : "Aturan agregasi: maks. 1 estimasi per kategori per gambar (dijumlahkan lintas gambar); total deteksi dicatat terpisah.";
    const aggLines = doc.splitTextToSize(aggregationNote, tableWidth);
    doc.text(aggLines, tableX, y);
    y += aggLines.length * 4 + 3;
    const disclaimerLines = doc.splitTextToSize(result.disclaimer, tableWidth);
    if (y + disclaimerLines.length * 4 > pageBottom) {
      doc.addPage();
      y = 18;
    }
    doc.text(disclaimerLines, tableX, y);

    for (let index = 0; index < previews.length; index += 1) {
      const imageResult = result.images[index];
      if (!imageResult) continue;
      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const element = new window.Image();
          element.onload = () => resolve(element);
          element.onerror = () => reject(new Error("Could not load image"));
          element.src = previews[index];
        });
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) continue;
        context.drawImage(image, 0, 0);
        imageResult.detections.forEach((detection) => {
          const [x1, y1, x2, y2] = detection.box;
          context.strokeStyle = classColors[detection.className] ?? "#2563eb";
          context.lineWidth = Math.max(3, canvas.width / 400);
          context.strokeRect(x1, y1, x2 - x1, y2 - y1);
          context.fillStyle = classColors[detection.className] ?? "#2563eb";
          context.fillRect(x1, Math.max(0, y1 - 28), Math.max(120, (detection.className.length + 5) * 12), 28);
          context.fillStyle = "#ffffff";
          context.font = "16px sans-serif";
          context.fillText(`${detection.className} ${Math.round(detection.confidence * 100)}%`, x1 + 6, Math.max(19, y1 - 8));
        });
        doc.addPage();
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(files[index]?.name || `Inspection image ${index + 1}`, 14, 16);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const pageWidth = 182;
        const pageHeight = (canvas.height / canvas.width) * pageWidth;
        doc.addImage(dataUrl, "JPEG", 14, 22, pageWidth, Math.min(pageHeight, 170));
      } catch {
        continue;
      }
    }
    doc.save("carscope-inspection-report.pdf");
  };

  return (
    <main className="min-h-screen bg-[#0e0e10] text-white [color-scheme:dark]">
      <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#0e0e10] px-5 lg:px-8">
        <div className="flex items-center gap-4">
          <Link href="/" className="grid size-8 place-items-center rounded-full border border-white/20 text-white/75 transition hover:border-white/50 hover:text-white" aria-label="Back to home"><ArrowLeft size={15} /></Link>
          <Link href="/" className="text-sm font-semibold text-white">CarScope</Link>
        </div>
        <button onClick={exportPdf} disabled={!result} className="flex h-9 items-center gap-2 rounded-full border border-white/25 px-4 text-xs font-medium text-white transition-all hover:border-2 hover:border-white/75 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border disabled:hover:border-white/25">
          <Download size={14} /> Export report
        </button>
      </header>

      <div
        style={workspaceStyle}
        className="grid min-h-[calc(100vh-4rem)] grid-cols-1 xl:grid-cols-[minmax(250px,var(--setup-width))_8px_minmax(420px,1fr)_8px_minmax(280px,var(--results-width))]"
      >
        <aside className="border-b border-white/10 bg-[#121214] p-5 text-white xl:m-3 xl:rounded-xl xl:border">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h1 className="shrink-0 whitespace-nowrap text-sm font-semibold text-white">Inspection setup</h1>
            <button
              type="button"
              onClick={() => setGuideOverride(true)}
              title="Quick Photo Guide"
              aria-label="Open Quick Photo Guide"
              className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full border border-white/10 px-2.5 py-1.5 text-[12px] font-medium leading-none text-zinc-300 transition hover:bg-white/5 hover:text-white"
            >
              <CircleHelp className="h-3.5 w-3.5 shrink-0" />
              <span>Guide</span>
            </button>
          </div>

          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            className={`group relative isolate grid min-h-40 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed px-4 text-center transition ${dragging ? "border-white/70 bg-white/10" : "border-white/25 bg-white/[0.035] hover:border-white/50 hover:bg-white/[0.055]"}`}
          >
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => event.target.files && addFiles(event.target.files)} />
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] bg-gradient-to-br from-white/[0.11] via-white/[0.035] to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(255,255,255,0.04)] backdrop-blur-md" />
            <span aria-hidden="true" className="pointer-events-none absolute -left-1/2 top-0 z-[1] h-full w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.22] to-transparent opacity-0 backdrop-blur-sm transition-all duration-700 ease-out group-hover:translate-x-[420%] group-hover:opacity-100" />
            <div className="relative z-10"><Upload className="mx-auto mb-2 text-white/65" size={20} /><p className="text-xs font-medium text-white/90">Drop or choose images</p><p className="mt-1 text-[11px] text-white/45">JPG, PNG, WebP · 15 MB</p></div>
          </div>

          {previews.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 text-[11px] text-white/45">{files.length}/8 images</p>
              <div className="grid grid-cols-4 gap-2 xl:grid-cols-3">
                {previews.map((preview, index) => (
                  <div key={`${preview}-${index}`} className={`group relative aspect-square overflow-hidden rounded-lg border ${activeImage === index ? "border-white/70" : "border-white/10"}`}>
                    <button onClick={() => setActiveImage(index)} className="h-full w-full"><Image src={preview} alt={`Inspection ${index + 1}`} fill unoptimized sizes="80px" className="object-cover" /></button>
                    <button onClick={() => removeFile(index)} className="absolute right-1 top-1 grid size-5 place-items-center bg-black/75 text-white opacity-0 group-hover:opacity-100" aria-label="Remove image"><Trash2 size={11} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 space-y-5">
            <label className="block">
              <span className="mb-2 block text-xs font-medium text-white/65">Vehicle segment</span>
              <div className="relative">
                <select value={vehicleSegment} onChange={(event) => setVehicleSegment(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-white/15 bg-[#151517] py-2 pl-3 pr-11 text-xs text-white outline-none transition focus:border-white/50">
                  {vehicleSegments.map((segment) => <option key={segment.id} value={segment.id}>{segment.label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/55" />
              </div>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-medium text-white/65">Workshop preference</span>
              <div className="relative">
                <select value={workshop} onChange={(event) => setWorkshop(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-white/15 bg-[#151517] py-2 pl-3 pr-11 text-xs text-white outline-none transition focus:border-white/50">
                  {workshopOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/55" />
              </div>
            </label>
            <label className="block">
              <div className="mb-2 flex items-center justify-between text-xs"><span className="font-medium text-white/65">Confidence threshold</span><span className="font-mono text-violet-200">{confidence.toFixed(2)}</span></div>
              <input
                type="range"
                min="0.05"
                max="0.90"
                step="0.05"
                value={confidence}
                onChange={(event) => setConfidence(Number(event.target.value))}
                style={{ "--slider-progress": `${((confidence - 0.05) / 0.85) * 100}%` } as CSSProperties}
                className="confidence-slider w-full"
              />
            </label>
          </div>

          {error && <div className="mt-5 rounded-lg border border-red-400/20 bg-red-950/35 px-3 py-2 text-xs leading-5 text-red-200">{error}</div>}
          <button onClick={runAnalysis} disabled={loading || !files.length} className={`group relative isolate mt-6 flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-white text-sm font-semibold text-black transition disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/35 ${!loading && files.length > 0 ? "hover:bg-white/85 hover:shadow-[0_0_24px_rgba(255,255,255,0.12)]" : ""}`}>
            {!loading && files.length > 0 && <span aria-hidden="true" className="pointer-events-none absolute -left-1/2 top-0 z-0 h-full w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/80 to-transparent opacity-0 backdrop-blur-sm transition-all duration-700 ease-out group-hover:translate-x-[420%] group-hover:opacity-100" />}
            <span className="relative z-10 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={15} className="animate-spin" />Analyzing</> : <><ScanLine size={15} />Start analysis</>}
            </span>
          </button>
        </aside>

        <div
          role="separator"
          aria-label="Resize inspection setup panel"
          aria-orientation="vertical"
          aria-valuenow={setupWidth}
          aria-valuemin={250}
          aria-valuemax={420}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              const next = setupWidth + (event.key === "ArrowRight" ? 16 : -16);
              setSetupWidth(Math.max(250, Math.min(420, next)));
            }
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            resizeStartRef.current = { target: "setup", pointerX: event.clientX, width: setupWidth };
            setResizeTarget("setup");
          }}
          onPointerMove={(event) => {
            const start = resizeStartRef.current;
            if (resizeTarget !== "setup" || start?.target !== "setup") return;
            const maxWidth = Math.max(250, Math.min(420, window.innerWidth - resultsWidth - 436));
            setSetupWidth(Math.max(250, Math.min(maxWidth, start.width + event.clientX - start.pointerX)));
          }}
          onPointerUp={() => { resizeStartRef.current = null; setResizeTarget(null); }}
          onPointerCancel={() => { resizeStartRef.current = null; setResizeTarget(null); }}
          className="group hidden cursor-col-resize touch-none items-center justify-center outline-none xl:flex"
        >
          <span aria-hidden="true" className="resize-grip size-8 shrink-0 rounded-md border border-white/15 bg-[#151517] transition group-hover:border-violet-300/50 group-hover:bg-violet-300/5 group-focus-visible:border-violet-300/70" />
        </div>

        <section className="relative z-10 flex min-h-[520px] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111113] text-white xl:my-3">
          <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
            <div className="flex min-w-0 items-center gap-1 text-xs">
              {previews.length > 1 && <button onClick={() => setActiveImage((activeImage - 1 + previews.length) % previews.length)} className="grid size-8 shrink-0 place-items-center text-white/65 transition hover:text-white"><ChevronLeft size={16} /></button>}
              <span className="truncate font-medium text-white/85">{files[activeImage]?.name ?? "Image canvas"}</span>
              {previews.length > 1 && <span className="ml-2 shrink-0 text-white/40">{activeImage + 1}/{previews.length}</span>}
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setShowBoxes(!showBoxes)} className="grid size-8 place-items-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white" title="Toggle boxes" aria-label="Toggle detection boxes">{showBoxes ? <Eye size={15} /> : <EyeOff size={15} />}</button>
              <button onClick={() => updateZoom(zoom - 0.25)} className="grid size-8 place-items-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white" title="Zoom out" aria-label="Zoom out"><Minus size={15} /></button>
              <span className="w-12 text-center text-[10px] text-white/45">{Math.round(zoom * 100)}%</span>
              <button onClick={() => updateZoom(zoom + 0.25)} className="grid size-8 place-items-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white" title="Zoom in" aria-label="Zoom in"><Plus size={15} /></button>
              <button onClick={() => updateZoom(1)} className="grid size-8 place-items-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white" title="Reset zoom" aria-label="Reset zoom"><RotateCcw size={14} /></button>
            </div>
          </div>

          <div
            ref={viewerRef}
            onPointerDown={startImagePan}
            onPointerMove={updateViewerPointer}
            onPointerUp={finishImagePan}
            onPointerCancel={finishImagePan}
            onLostPointerCapture={finishImagePan}
            className={`relative flex-1 overflow-hidden p-5 sm:p-8 ${zoom < 1 ? isPanningImage ? "cursor-grabbing" : "cursor-grab" : zoom > 1 ? "cursor-crosshair" : "cursor-default"}`}
          >
            {activePreview ? (
              <div
                ref={imageStageRef}
                className="relative mx-auto overflow-hidden rounded-lg"
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  aspectRatio: activeResult ? `${activeResult.width}/${activeResult.height}` : "4/3",
                }}
              >
                <div
                  className={`relative h-full w-full ${isPanningImage ? "" : "transition-transform duration-100 ease-out motion-reduce:transition-none"}`}
                  style={{ transform: `${panTransform} scale(${zoom})`, transformOrigin: "center center" }}
                >
                  <Image src={activePreview} alt="Uploaded vehicle" fill unoptimized sizes="900px" className="object-contain" />
                  {showBoxes && activeResult?.detections.map((detection) => {
                    const [x1, y1, x2, y2] = detection.box;
                    const left = (x1 / activeResult.width) * 100;
                    const top = (y1 / activeResult.height) * 100;
                    const width = ((x2 - x1) / activeResult.width) * 100;
                    const height = ((y2 - y1) / activeResult.height) * 100;
                    const selected = focusedDetection === detection.id;
                    const color = classColors[detection.className] ?? "#ffffff";
                    return (
                      <button key={detection.id} onClick={() => setSelectedDetection(detection.id)} aria-label={`${detection.className}, ${Math.round(detection.confidence * 100)} percent confidence`} className="absolute border transition duration-200"
                        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, borderColor: selected ? color : `${color}cc`, backgroundColor: selected ? `${color}28` : `${color}12`, boxShadow: selected ? `0 0 0 1px ${color}66, 0 0 18px ${color}88` : "none", zIndex: selected ? 20 : 10 }}>
                        <span className="absolute left-[-1px] top-[-25px] whitespace-nowrap rounded-md border bg-black/75 px-2 py-1 text-[10px] font-medium text-white shadow-sm backdrop-blur-md" style={{ borderColor: `${color}88` }}>{detection.className} · {Math.round(detection.confidence * 100)}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid h-full min-h-[450px] place-items-center"><div className="text-center text-white/40"><ImagePlus className="mx-auto mb-3" size={28} /><p className="text-sm">Upload a vehicle photo to begin</p></div></div>
            )}
            {zoom > 1 && <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-lg border border-white/15 bg-black/70 px-3 py-2 text-[10px] text-white/75 backdrop-blur-md">Move pointer to inspect · {Math.round(zoom * 100)}%</div>}
            {zoom < 1 && activePreview && <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-lg border border-white/15 bg-black/70 px-3 py-2 text-[10px] text-white/75 backdrop-blur-md">Drag to position image · {Math.round(zoom * 100)}%</div>}
          </div>
        </section>

        <div
          role="separator"
          aria-label="Resize detection results panel"
          aria-orientation="vertical"
          aria-valuenow={resultsWidth}
          aria-valuemin={280}
          aria-valuemax={420}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              const next = resultsWidth + (event.key === "ArrowLeft" ? 16 : -16);
              setResultsWidth(Math.max(280, Math.min(420, next)));
            }
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            resizeStartRef.current = { target: "results", pointerX: event.clientX, width: resultsWidth };
            setResizeTarget("results");
          }}
          onPointerMove={(event) => {
            const start = resizeStartRef.current;
            if (resizeTarget !== "results" || start?.target !== "results") return;
            const maxWidth = Math.max(280, Math.min(420, window.innerWidth - setupWidth - 436));
            setResultsWidth(Math.max(280, Math.min(maxWidth, start.width + start.pointerX - event.clientX)));
          }}
          onPointerUp={() => { resizeStartRef.current = null; setResizeTarget(null); }}
          onPointerCancel={() => { resizeStartRef.current = null; setResizeTarget(null); }}
          className="group relative z-0 hidden cursor-col-resize touch-none items-center justify-center outline-none xl:flex"
        >
          <span aria-hidden="true" className="resize-grip size-8 shrink-0 rounded-md border border-white/15 bg-[#151517] transition group-hover:border-violet-300/50 group-hover:bg-violet-300/5 group-focus-visible:border-violet-300/70" />
        </div>

        <aside className="border-t border-white/10 bg-[#121214] p-5 text-white xl:m-3 xl:rounded-xl xl:border">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Detection results</h2></div>
          {result ? (
            <>
              <div className="mt-4 grid grid-cols-3 border-y border-white/10 py-3">
                <div className="px-2"><p className="text-xl font-semibold">{detections.length}</p><p className="mt-1 text-[10px] text-white/45">Detections</p></div>
                <div className="border-x border-white/10 px-3"><p className="text-xl font-semibold">{new Set(detections.map((item) => item.className)).size}</p><p className="mt-1 text-[10px] text-white/45">Categories</p></div>
                <div className="px-3"><p className="text-xl font-semibold">{result.images.length}</p><p className="mt-1 text-[10px] text-white/45">Images</p></div>
              </div>
              {activeResult?.detections.length ? (
                <div className="mt-3 -mx-3 max-h-[calc(100vh-19rem)] overflow-y-auto pr-1">
                  {activeResult.detections.map((detection) => (
                    <button key={detection.id} onClick={() => setSelectedDetection(detection.id)} onMouseEnter={() => setHoveredDetection(detection.id)} onMouseLeave={() => setHoveredDetection(null)} onFocus={() => setHoveredDetection(detection.id)} onBlur={() => setHoveredDetection(null)} className={`w-full border-b border-white/10 px-3 py-3 text-left transition ${focusedDetection === detection.id ? "bg-white/[0.06]" : "hover:bg-white/[0.035]"}`}>
                      <div className="flex items-start justify-between"><div className="flex items-center gap-2"><span className="size-1.5 rounded-full" style={{ backgroundColor: classColors[detection.className] ?? "#ffffff", boxShadow: focusedDetection === detection.id ? `0 0 8px ${classColors[detection.className] ?? "#ffffff"}` : "none" }} /><span className="text-xs font-medium capitalize text-white/90">{detection.className}</span></div><span className="font-mono text-[10px] text-white/65">{Math.round(detection.confidence * 100)}%</span></div>
                      <div className="mt-2 flex justify-between gap-2 text-[10px] text-white/45"><span>{detection.severity} · {detection.areaPercent}% area proxy</span><span className="shrink-0">{detection.box.map(Math.round).join(", ")}</span></div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-5 border-y border-white/10 py-5 text-center"><Check className="mx-auto text-emerald-300" size={20} /><p className="mt-2 text-xs font-medium text-white/90">No damage detected</p><p className="mt-1 text-[10px] leading-4 text-white/45">This is a model result, not a confirmation that the vehicle is damage-free.</p></div>
              )}
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">Indicative repair cost</p>
                <p className="mt-2 text-lg font-semibold text-white">
                  {costSummary.hasEstimate
                    ? formatCostRange(costSummary.totalMin, costSummary.totalMax, costSummary.hasOpenEndedMax)
                    : detections.length
                      ? "Belum tersedia"
                      : "No damage detected"}
                </p>
                <p className="mt-2 text-[10px] leading-4 text-amber-200/75">
                  {result.disclaimer}
                </p>
                {costSummary.hasEstimate && (
                  <p className="mt-1.5 text-[10px] leading-4 text-white/45">
                    Agregasi anti-hitung-ganda: maks. 1 estimasi per kategori per gambar (dijumlahkan lintas gambar).
                    {costSummary.unavailableCategories.length > 0 && (
                      <> Tidak termasuk kategori tanpa tarif publik: {costSummary.unavailableCategories.join(", ")}.</>
                    )}
                  </p>
                )}
                {costSummary.breakdown.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {costSummary.breakdown.map((item) => (
                      <div key={item.category} className="border-t border-white/10 pt-3">
                        <div className="flex items-start justify-between gap-2 text-[10px]">
                          <span className="font-medium capitalize text-white/75">
                            {item.category} · {item.count} deteksi
                            {item.billableUnits > 1 ? ` (${item.billableUnits} gambar)` : ""}
                          </span>
                          <span className="text-right text-white/65">
                            {item.available && item.minimum !== null && item.maximum !== null
                              ? formatCostRange(item.minimum, item.maximum, item.openEndedMax)
                              : "Belum tersedia"}
                          </span>
                        </div>
                        {item.unit && item.available && (
                          <p className="mt-0.5 text-[10px] text-white/50">Satuan: {item.unit}</p>
                        )}
                        <p className="mt-1 text-[10px] leading-4 text-white/45">
                          {item.available ? item.scopeNote : item.reason}
                        </p>
                        {!item.available && item.scopeNote && item.scopeNote !== item.reason && (
                          <p className="mt-0.5 text-[10px] leading-4 text-white/35">{item.scopeNote}</p>
                        )}
                        {item.sources.map((source) => (
                          <a
                            key={source.url}
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 block truncate text-[10px] text-violet-200/75 underline decoration-white/20 underline-offset-2"
                          >
                            {source.publisher}: {source.title}
                          </a>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="mt-5 border-y border-white/10 p-6 text-center"><Box className="mx-auto text-white/30" size={24} /><p className="mt-3 text-xs text-white/50">Results will appear after analysis.</p></div>
          )}
        </aside>
      </div>

      <PhotoGuideModal
        open={guideOpen}
        dontShowAgain={dontShowGuideAgain}
        onDontShowAgainChange={setDontShowDraft}
        onClose={handleCloseGuide}
      />
    </main>
  );
}
