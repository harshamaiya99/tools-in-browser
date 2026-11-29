# Repository guide

## Project purpose

This is a browser-based collection of tools, not a LaTeX-only application. The home page lists available tools, and each tool should remain isolated behind a clear entry in the tool directory.

## Project layout

- `src/App.tsx`: routes between the home page and the active tool using refresh-safe URL hash routes.
- `src/components/ToolsHome.tsx`: tool directory landing page.
- `src/data/tools.ts`: metadata used to populate the tool directory.
- `src/components/ui/`: shared shadcn-style UI components.
- `src/components/Latex*.tsx`, `src/components/Toolbar.tsx`: LaTeX editor UI.
- `src/components/MarkdownEditor.tsx`: Markdown editor, file actions, persistence, and sanitized live preview.
- `src/components/EncodingTool.tsx`: text-only encoding and decoding interface.
- `src/lib/encoding.ts`: local text encoding routines used by the Encoding tool.
- `src/components/QrCodeTool.tsx`: browser-side QR generation controls, preview, and PNG download.
- `src/components/PaintTool.tsx`: canvas drawing tools, history, image import, and PNG export.
- `src/components/ImageCompressorTool.tsx`: browser-side image resizing, format conversion, compression, and download.
- `src/components/PdfToolkit.tsx`: browser-side PDF merging, page extraction with previews, visual page reordering/deletion, range splitting, image-based compression, per-page rotation, signatures, metadata editing, page enhancements, text extraction, and image/PDF conversion.
- `src/tex.worker.ts`: Tectonic WebAssembly initialization, package loading, and compilation.
- `src/data/templates.ts`: LaTeX starter documents.
- `src/tex-assets/`: compatibility TeX files, fonts, and their license notices.

## Development

- Install dependencies with `npm install`.
- Start the dev server with `npm run dev`.
- Run `npm run build` to type-check and create a production build.
- Use Windows-style path separators in shell commands when working on Windows.
- There is no dedicated test script currently. Add focused tests when introducing testable shared behavior or a test framework.

## Adding tools

- Add tool metadata to `src/data/tools.ts`; use a stable, kebab-case ID.
- Keep each tool's UI and state in its own component/feature area.
- Use the shared `ThemeProvider` and `ThemeToggle` for application-wide theme behavior; keep both light and dark themes usable when adding UI.
- Use a left-arrow “Back to all tools” button in every tool header, including future tools, to return to the tool directory.
- Render Markdown through `marked` and sanitize generated HTML with DOMPurify before injecting it into the preview.
- Wire the tool ID to its view in `src/App.tsx`.
- Keep shared UI in `src/components/ui/` only when it is genuinely reusable.
- Preserve responsive behavior and the existing dark visual language.
- When adding or updating any tool, verify its layout and controls at phone widths (320–700 px), tablet widths, and desktop sizes in both themes. Keep touch targets usable, prevent horizontal overflow, and avoid nested page scrollbars.
- Do not load a tool's large dependencies or initialize its runtime while the home page is displayed unless necessary.
- Keep encoding input ephemeral; do not persist or transmit it. Make clear that JWT decoding is not signature verification.
- Keep QR input local to the browser and do not persist or transmit it.
- Keep Paint Studio drawings local to the browser; canvas drawing history is in-memory and should not be uploaded or persisted without an explicit product decision.
- Keep Image Compressor inputs and processing local to the browser; do not upload or persist selected images.
- Keep PDF Toolkit files and page operations local to the browser; do not upload or persist selected PDFs.
- Keep PDF rendering dependencies lazy-loaded with the PDF Toolkit; do not initialize them from the home page.

## LaTeX compiler constraints

- Compilation runs client-side in a Web Worker using the pinned `glyphtex-engine` dependency.
- The engine's core TeX bundle and WebAssembly are fetched on first compile.
- GlyphTeX package sets are resolved from missing-file results and loaded on demand; downloadable assets are cached using the browser Cache API when available.
- The engine does not provide a generic CTAN installer. The project is static-hosted and CTAN endpoints do not permit direct browser cross-origin package downloads. Do not describe the app as supporting arbitrary CTAN packages.
- A short package-declaration scan preloads known package sets and project compatibility files before compilation. Keep this as a best-effort optimization; TeX package loading is not a complete parser for LaTeX source.
- Add project compatibility files only when needed. Store them under `src/tex-assets/texmf/`, fonts under `src/tex-assets/fonts/`, and update `src/tex-assets/THIRD_PARTY_NOTICES.txt` and relevant license files.
- Preserve clear diagnostics and use compiler failure messages when compilation fails; avoid showing stale missing-file errors after a later failure.
- Avoid unnecessary compile/retry loops: the WASM engine has finite memory, and large documents or repeated compilation can exhaust it.

## Documentation maintenance

Update `README.md` and this file when a major change affects project purpose, tool navigation, architecture, dependencies, setup/build commands, compiler capability, asset delivery, or contributor conventions. Keep documented behavior aligned with the implementation; call out material limitations instead of implying unsupported capabilities.
