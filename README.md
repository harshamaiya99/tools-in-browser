# Tools in Browser

A growing collection of small, browser-based tools. It currently includes a LaTeX editor, a Markdown editor, a text encoder/decoder, a QR code generator, a simple paint tool, an image compressor, and a PDF toolkit.

Choose dark or light appearance with the theme button in the header; the preference is saved in this browser.
Each tool has a URL hash route, so you can refresh a tool page or share its link without requiring server-side route handling.
The home page includes category filters and search to find tools quickly; tool content is processed in the browser and not uploaded.

## Live app

Visit **[tools-in-browser.vercel.app](https://tools-in-browser.vercel.app/)** to use the deployed app.

## Features

- Write and edit LaTeX with syntax highlighting.
- Compile in the browser with Tectonic WebAssembly through `glyphtex-engine`.
- Preview and save generated PDFs.
- Open and download `.tex` files, use starter templates, and keep editor content in browser storage.
- Load supported TeX package sets and compatibility assets on demand.
- Write Markdown with syntax highlighting, a sanitized live preview, starter templates, and `.md` file import/export.
- Keep Markdown editor content in browser storage; documents are processed locally.
- Encode and decode text as Hex, Base32, Base58, Base64, CBOR text strings, HTML entities, and URL components; inspect JWT headers and payloads locally.
- Keep encoding input ephemeral: it is not uploaded or saved. JWT decoding does not verify signatures.
- Generate QR codes for text and URLs with adjustable image size and error correction, then download them as PNG files.
- Generate QR codes entirely in the browser; content is not uploaded or saved.
- Draw with a pencil, eraser, lines, and shapes; choose colors and brush sizes, undo/redo, import images, and export a 1200 × 800 PNG canvas.
- Paint drawings stay in browser memory and are not uploaded or saved automatically.
- Resize images with their aspect ratio locked, convert to JPEG, WebP, or PNG, compare the output size, and download the result locally.
- Image compression and preview happen in the browser; selected images are not uploaded or saved.
- The PDF Toolkit provides 15 focused operations: merge, split, extract pages, organize, compress, rotate pages individually, rotate/crop all pages, add page numbers, watermark, sign, edit metadata, convert images to PDF, convert PDF pages to JPG or PNG, and extract selectable text. Files are processed locally and are not uploaded.
- PDF compression converts pages to images, so text is no longer selectable or searchable; text extraction does not perform OCR on scanned pages. PDF conversion and previews use a lazily loaded PDF.js renderer.
- PDF signatures are visual marks only, not cryptographic signatures. Encrypted, damaged, or otherwise unsupported PDFs cannot be edited by the PDF Toolkit.

Documents are compiled locally in the browser. The first compilation downloads the compiler WebAssembly and core TeX bundle (about 20 MB combined). Optional supported package sets and needed compatibility assets are loaded as required; downloaded package assets are cached by the browser.

The compiler supports its core bundle, listed GlyphTeX package sets, and a small set of project compatibility assets in `src/tex-assets/`. It does not automatically install arbitrary CTAN packages. Some LaTeX packages also require tools or engine features unavailable in WebAssembly.

## Getting started

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create and locally preview a production build:

```bash
npm run build
npm run preview
```

## Project structure

```text
src/
  components/
    ui/                  Shared shadcn-style UI primitives
    ToolsHome.tsx        Tool directory / landing page
    MarkdownEditor.tsx   Markdown source editor and live preview
    EncodingTool.tsx     Text encoding/decoding interface
    QrCodeTool.tsx       QR code generator and PNG download
    PaintTool.tsx        Canvas drawing tools and image import/export
    ImageCompressorTool.tsx Image resizing, format conversion, and compression
    Toolbar.tsx          LaTeX editor toolbar
    LatexEditorPane.tsx  Source editor and file actions
    LatexPreviewPane.tsx PDF preview and download
  data/
    tools.ts             Tool directory entries
    templates.ts         LaTeX starter documents
    markdown-templates.ts Markdown starter documents
  lib/
    encoding.ts          Text encoding and decoding routines
  tex-assets/
    fonts/               Compatibility font files and licenses
    texmf/               Project-specific TeX compatibility files
  tex.worker.ts          Browser compiler, package loading, and caching
  App.tsx                Tool navigation and LaTeX editor state
```

## Adding a tool

1. Add its metadata to `src/data/tools.ts`.
2. Implement its UI in `src/components/` (or a dedicated feature directory if it grows).
3. Add a tool view and connect its ID in `src/App.tsx`.
4. Keep tool-specific state and dependencies isolated from other tools where practical.
5. Check the tool at phone (320–700 px), tablet, and desktop widths in both themes; keep touch controls usable and avoid horizontal overflow or unnecessary nested scrollbars.
6. Update this README and `AGENTS.md` when the addition changes project structure, architecture, setup, or shared conventions.

## TeX assets and licenses

Compatibility files and fonts are kept separate from the tool directory and templates in `src/tex-assets/`. Review `src/tex-assets/THIRD_PARTY_NOTICES.txt` and the accompanying font license before changing or redistributing those assets.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run TypeScript project builds and create the production bundle |
| `npm run preview` | Serve the production bundle locally |
