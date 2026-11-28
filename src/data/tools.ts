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
    details: ["Live PDF preview", "Private by design"],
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
    details: ["8 encoding formats", "No server or saved history"],
  },
];
