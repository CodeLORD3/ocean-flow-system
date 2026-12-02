import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Loader2 } from "lucide-react";
import { HAS_NATIVE_PROMISE_WITH_RESOLVERS, PROMISE_WITH_RESOLVERS_SOURCE } from "@/lib/legacyPolyfills";

const PDF_WORKER_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.9.155/pdf.worker.min.mjs`;
pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;

// Chrome < 119 lacks Promise.withResolvers, which the PDF worker calls. There
// the same worker is started behind a tiny module that installs the polyfill
// first; newer browsers keep loading the worker exactly as before.
if (!HAS_NATIVE_PROMISE_WITH_RESOLVERS && typeof Worker === "function") {
  try {
    const polyfill = URL.createObjectURL(new Blob([PROMISE_WITH_RESOLVERS_SOURCE], { type: "text/javascript" }));
    const entry = URL.createObjectURL(
      new Blob([`import ${JSON.stringify(polyfill)};\nimport ${JSON.stringify(PDF_WORKER_URL)};\n`], { type: "text/javascript" }),
    );
    pdfjsLib.GlobalWorkerOptions.workerPort = new Worker(entry, { type: "module" });
  } catch {
    // Fall back to the normal worker URL.
  }
}

interface PdfViewerProps {
  url: string;
  zoom: number;
}

export function PdfViewer({ url, zoom }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());

  // Load PDF and render all pages
  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    setLoading(true);
    setError(null);

    const loadPdf = async () => {
      try {
        const pdf = await pdfjsLib.getDocument({ url }).promise;
        if (cancelled) return;

        setNumPages(pdf.numPages);

        // Clear container
        container.innerHTML = "";
        canvasRefs.current.clear();

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          if (cancelled) return;

          const viewport = page.getViewport({ scale: 1.5 * zoom });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = "100%";
          canvas.style.maxWidth = `${viewport.width}px`;
          canvas.style.borderRadius = "4px";
          if (i > 1) canvas.style.marginTop = "12px";

          container.appendChild(canvas);
          canvasRefs.current.set(i, canvas);

          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport }).promise;
          }
        }
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Kunde inte ladda PDF");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadPdf();
    return () => { cancelled = true; };
  }, [url, zoom]);

  return (
    <div className="w-full">
      {loading && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <div className="text-center py-12 text-sm text-destructive">{error}</div>
      )}
      <div ref={containerRef} className="flex flex-col items-center" />
    </div>
  );
}
