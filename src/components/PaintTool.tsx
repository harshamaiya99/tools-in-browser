import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  ArrowLeft,
  Circle,
  Download,
  Eraser,
  ImagePlus,
  Minus,
  Paintbrush,
  Redo2,
  Square,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/ThemeProvider";

const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;
const MAX_HISTORY = 10;

type PaintToolKind = "pencil" | "eraser" | "line" | "rectangle" | "ellipse";

const paintTools: Array<{ id: PaintToolKind; label: string; icon: typeof Paintbrush }> = [
  { id: "pencil", label: "Pencil", icon: Paintbrush },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "line", label: "Line", icon: Minus },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
];

const colorPresets = ["#111114", "#ffffff", "#e5484d", "#f08c32", "#e6b422", "#46a758", "#3182ce", "#805ad5"];

export function PaintTool({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const historyRef = useRef<ImageData[]>([]);
  const historyIndexRef = useRef(0);
  const drawingRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    previousX: number;
    previousY: number;
    before: ImageData;
  } | null>(null);
  const [activeTool, setActiveTool] = useState<PaintToolKind>("pencil");
  const [color, setColor] = useState("#111114");
  const [brushSize, setBrushSize] = useState(8);
  const [filledShapes, setFilledShapes] = useState(false);
  const [historyStatus, setHistoryStatus] = useState({ index: 0, length: 1 });
  const [error, setError] = useState<string | null>(null);

  const canUndo = historyStatus.index > 0;
  const canRedo = historyStatus.index < historyStatus.length - 1;

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    element.width = CANVAS_WIDTH;
    element.height = CANVAS_HEIGHT;
    const context = element.getContext("2d");
    if (!context) {
      setError("Canvas is not supported by this browser.");
      return;
    }
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    historyRef.current = [context.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)];
    historyIndexRef.current = 0;
    setHistoryStatus({ index: 0, length: 1 });
  }, []);

  const getContext = () => canvasRef.current?.getContext("2d") ?? null;

  const commitHistory = useCallback(() => {
    const context = getContext();
    if (!context) return;
    const next = historyRef.current.slice(0, historyIndexRef.current + 1);
    next.push(context.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT));
    if (next.length > MAX_HISTORY) next.shift();
    historyRef.current = next;
    historyIndexRef.current = next.length - 1;
    setHistoryStatus({ index: historyIndexRef.current, length: next.length });
  }, []);

  const restoreHistory = (index: number) => {
    const context = getContext();
    const state = historyRef.current[index];
    if (!context || !state) return;
    context.putImageData(state, 0, 0);
    historyIndexRef.current = index;
    setHistoryStatus({ index, length: historyRef.current.length });
  };

  const undo = useCallback(() => {
    if (historyIndexRef.current > 0) restoreHistory(historyIndexRef.current - 1);
  }, []);

  const redo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) restoreHistory(historyIndexRef.current + 1);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [redo, undo]);

  const pointFromEvent = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (CANVAS_WIDTH / rect.width),
      y: (event.clientY - rect.top) * (CANVAS_HEIGHT / rect.height),
    };
  };

  const prepareStroke = (context: CanvasRenderingContext2D, kind: PaintToolKind) => {
    context.lineWidth = brushSize;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = kind === "eraser" ? "#ffffff" : color;
    context.fillStyle = kind === "eraser" ? "#ffffff" : color;
  };

  const drawShape = (
    context: CanvasRenderingContext2D,
    kind: "line" | "rectangle" | "ellipse",
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    context.beginPath();
    if (kind === "line") {
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
      return;
    }
    if (kind === "rectangle") {
      const x = Math.min(x1, x2);
      const y = Math.min(y1, y2);
      const width = Math.abs(x2 - x1);
      const height = Math.abs(y2 - y1);
      if (filledShapes) context.fillRect(x, y, width, height);
      else context.strokeRect(x, y, width, height);
      return;
    }
    const radiusX = Math.abs(x2 - x1) / 2;
    const radiusY = Math.abs(y2 - y1) / 2;
    if (radiusX === 0 || radiusY === 0) return;
    context.ellipse((x1 + x2) / 2, (y1 + y2) / 2, radiusX, radiusY, 0, 0, Math.PI * 2);
    if (filledShapes) context.fill();
    else context.stroke();
  };

  const startDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const context = getContext();
    if (!context) return;
    const { x, y } = pointFromEvent(event);
    const before = context.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawingRef.current = { pointerId: event.pointerId, startX: x, startY: y, previousX: x, previousY: y, before };
    event.currentTarget.setPointerCapture(event.pointerId);
    prepareStroke(context, activeTool);
    if (activeTool === "pencil" || activeTool === "eraser") {
      context.beginPath();
      context.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      context.fill();
    }
    setError(null);
  };

  const continueDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    const drawing = drawingRef.current;
    const context = getContext();
    if (!drawing || !context || drawing.pointerId !== event.pointerId) return;
    const { x, y } = pointFromEvent(event);
    prepareStroke(context, activeTool);
    if (activeTool === "pencil" || activeTool === "eraser") {
      context.beginPath();
      context.moveTo(drawing.previousX, drawing.previousY);
      context.lineTo(x, y);
      context.stroke();
      drawing.previousX = x;
      drawing.previousY = y;
      return;
    }
    context.putImageData(drawing.before, 0, 0);
    prepareStroke(context, activeTool);
    drawShape(context, activeTool, drawing.startX, drawing.startY, x, y);
  };

  const finishDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    const drawing = drawingRef.current;
    const context = getContext();
    if (!drawing || !context || drawing.pointerId !== event.pointerId) return;
    if (activeTool !== "pencil" && activeTool !== "eraser") {
      const { x, y } = pointFromEvent(event);
      context.putImageData(drawing.before, 0, 0);
      prepareStroke(context, activeTool);
      drawShape(context, activeTool, drawing.startX, drawing.startY, x, y);
    }
    drawingRef.current = null;
    commitHistory();
  };

  const clearCanvas = () => {
    const context = getContext();
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    commitHistory();
    setError(null);
  };

  const importImage = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose a supported image file.");
      return;
    }
    try {
      const image = await createImageBitmap(file);
      const context = getContext();
      if (!context) throw new Error("Canvas is not supported by this browser.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      const scale = Math.min(CANVAS_WIDTH / image.width, CANVAS_HEIGHT / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (CANVAS_WIDTH - width) / 2, (CANVAS_HEIGHT - height) / 2, width, height);
      image.close();
      commitHistory();
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this image.");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const downloadPng = () => {
    const element = canvasRef.current;
    if (!element) return;
    element.toBlob((blob) => {
      if (!blob) {
        setError("Could not export the drawing as a PNG.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "drawing.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    }, "image/png");
  };

  return (
    <TooltipProvider delayDuration={350}>
      <main className="app-shell paint-app-shell">
        <header className="toolbar paint-toolbar">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="icon" className="toolbar-icon editor-home-button" onClick={onBack} aria-label="Back to all tools">
              <ArrowLeft />
            </Button>
            <div className="paint-brand-mark"><Paintbrush aria-hidden="true" /></div>
            <div className="hidden min-w-0 sm:block">
              <div className="brand-title">Paint Studio</div>
              <div className="brand-subtitle">A simple drawing canvas</div>
            </div>
          </div>
          <div className="paint-toolbar-actions">
            <ThemeToggle />
            <span className="toolbar-divider" />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" className="pane-action-button pane-action-icon" onClick={undo} disabled={!canUndo} aria-label="Undo">
                  <Undo2 />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Undo (Ctrl / ⌘ + Z)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" className="pane-action-button pane-action-icon" onClick={redo} disabled={!canRedo} aria-label="Redo">
                  <Redo2 />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Redo (Ctrl / ⌘ + Shift + Z)</TooltipContent>
            </Tooltip>
            <span className="toolbar-divider" />
            <input ref={fileInputRef} className="sr-only" type="file" accept="image/*" aria-label="Import image" onChange={(event) => void importImage(event.currentTarget.files?.[0])} />
            <Button variant="outline" size="sm" className="pane-action-button" onClick={() => fileInputRef.current?.click()}>
              <ImagePlus /> <span className="hidden sm:inline">Open image</span>
            </Button>
            <Button size="sm" className="paint-export-button" onClick={downloadPng}>
              <Download /> <span className="hidden sm:inline">Export PNG</span>
            </Button>
          </div>
        </header>

        <div className="paint-workspace">
          <aside className="paint-toolbox" aria-label="Drawing controls">
            <div className="paint-tool-group">
              <span className="paint-group-label">TOOLS</span>
              <div className="paint-tool-grid">
                {paintTools.map(({ id, label, icon: Icon }) => (
                  <Tooltip key={id}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={`paint-tool-button ${activeTool === id ? "paint-tool-selected" : ""}`}
                        onClick={() => setActiveTool(id)}
                        aria-label={label}
                        aria-pressed={activeTool === id}
                      >
                        <Icon aria-hidden="true" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{label}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>

            <div className="paint-tool-group">
              <span className="paint-group-label">COLOR</span>
              <div className="paint-color-picker-row">
                <label className="paint-color-input-wrap" title="Choose drawing color">
                  <input type="color" value={color} onChange={(event) => setColor(event.currentTarget.value)} aria-label="Drawing color" />
                </label>
                <span className="paint-color-value">{color.toUpperCase()}</span>
              </div>
              <div className="paint-palette" aria-label="Color presets">
                {colorPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`paint-color-swatch ${color.toLowerCase() === preset ? "paint-color-active" : ""}`}
                    style={{ backgroundColor: preset }}
                    onClick={() => setColor(preset)}
                    aria-label={`Set color ${preset}`}
                    aria-pressed={color.toLowerCase() === preset}
                  />
                ))}
              </div>
            </div>

            <div className="paint-tool-group">
              <label className="paint-group-label" htmlFor="paint-brush-size">BRUSH SIZE <span>{brushSize}px</span></label>
              <input
                id="paint-brush-size"
                className="paint-size-slider"
                type="range"
                min="1"
                max="48"
                value={brushSize}
                onChange={(event) => setBrushSize(Number(event.currentTarget.value))}
              />
            </div>

            {(activeTool === "rectangle" || activeTool === "ellipse") && (
              <label className="paint-fill-option">
                <input type="checkbox" checked={filledShapes} onChange={(event) => setFilledShapes(event.currentTarget.checked)} />
                Fill shape
              </label>
            )}

            <div className="paint-toolbox-footer">
              <span>CANVAS</span>
              <strong>{CANVAS_WIDTH} × {CANVAS_HEIGHT}</strong>
              <Button variant="ghost" size="sm" className="paint-clear-button" onClick={clearCanvas}>
                <Trash2 /> Clear canvas
              </Button>
            </div>
          </aside>

          <section className="paint-stage" aria-label="Drawing canvas">
            {error && <div className="paint-error" role="alert">{error}</div>}
            <div className="paint-canvas-frame">
              <canvas
                ref={canvasRef}
                className={`paint-canvas paint-canvas-${activeTool}`}
                aria-label="Drawing canvas, 1200 by 800 pixels"
                onPointerDown={startDrawing}
                onPointerMove={continueDrawing}
                onPointerUp={finishDrawing}
                onPointerCancel={finishDrawing}
              />
            </div>
            <div className="paint-stage-caption">Click and drag to draw · Ctrl / ⌘ + Z to undo</div>
          </section>
        </div>
      </main>
    </TooltipProvider>
  );
}
