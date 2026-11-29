export interface BrowserTool {
  id: string;
  name: string;
  category: string;
  description: string;
  details: string[];
}

export const tools: BrowserTool[] = [
  {
    id: "latex-editor",
    name: "LaTeX Editor",
    category: "Writing",
    description: "Write LaTeX, compile it in your browser, and preview the finished PDF beside your code.",
    details: ["Live PDF preview", "Browser compilation"],
  },
  {
    id: "markdown-editor",
    name: "Markdown Editor",
    category: "Writing",
    description: "Write Markdown with syntax highlighting and see a clean, live preview as you type.",
    details: ["Live preview", "Open and export .md"],
  },
  {
    id: "encoding",
    name: "Text Encoder",
    category: "Developer",
    description: "Encode and decode text in common formats with instant, private browser-side conversions.",
    details: ["8 encoding formats", "JWT inspection"],
  },
  {
    id: "qr-code-generator",
    name: "QR Code Generator",
    category: "Utilities",
    description: "Turn text or a URL into a downloadable QR code, with adjustable image size and error correction.",
    details: ["Live preview", "Adjustable error correction"],
  },
  {
    id: "paint",
    name: "Paint Studio",
    category: "Creative",
    description: "Sketch with a pencil, erase, draw shapes, import an image, and export your canvas as PNG.",
    details: ["Undo and redo", "Import and export PNG"],
  },
  {
    id: "image-compressor",
    name: "Image Compressor",
    category: "Utilities",
    description: "Reduce image file size or dimensions while keeping the original aspect ratio.",
    details: ["JPEG, WebP, and PNG", "Aspect-ratio resize"],
  },
  {
    id: "pdf-toolkit",
    name: "PDF Toolkit",
    category: "Utilities",
    description: "Merge, split, rotate, crop, and number PDF pages; add watermarks and convert PDFs or images.",
    details: ["Page edits and enhancements", "PDF and image conversion"],
  },
];
