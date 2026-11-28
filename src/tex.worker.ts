/// <reference lib="webworker" />

import {
  parsePackIndex,
  resolveMissing,
  TexEngine,
  unpackTarGz,
  type PackIndex,
  type TexEngine as TexEngineInstance,
} from "glyphtex-engine";
import wasmUrl from "glyphtex-engine/wasm?url";
import bundleUrl from "glyphtex-engine/bundle?url";
import carlitoRegularUrl from "./tex-assets/fonts/Carlito-Regular.ttf?url";
import carlitoBoldUrl from "./tex-assets/fonts/Carlito-Bold.ttf?url";
import carlitoItalicUrl from "./tex-assets/fonts/Carlito-Italic.ttf?url";
import carlitoBoldItalicUrl from "./tex-assets/fonts/Carlito-BoldItalic.ttf?url";

const carlitoFontUrls: Array<[string, string]> = [
  ["Carlito-Regular.ttf", carlitoRegularUrl],
  ["Carlito-Bold.ttf", carlitoBoldUrl],
  ["Carlito-Italic.ttf", carlitoItalicUrl],
  ["Carlito-BoldItalic.ttf", carlitoBoldItalicUrl],
];

const localTexFileLoaders: Record<string, () => Promise<string>> = {
  "bkm-xetex.def": async () => (await import("./tex-assets/texmf/bkm-xetex.def?raw")).default,
  "bookmark.sty": async () => (await import("./tex-assets/texmf/bookmark.sty?raw")).default,
  "carlito.sty": async () => (await import("./tex-assets/texmf/carlito.sty?raw")).default,
  "changepage.sty": async () => (await import("./tex-assets/texmf/changepage.sty?raw")).default,
  "dvipsnam.def": async () => (await import("./tex-assets/texmf/dvipsnam.def?raw")).default,
  "ifluatex.sty": async () => (await import("./tex-assets/texmf/ifluatex.sty?raw")).default,
  "ifxetex.sty": async () => (await import("./tex-assets/texmf/ifxetex.sty?raw")).default,
  "marvosym.sty": async () => (await import("./tex-assets/texmf/marvosym.sty?raw")).default,
  "needspace.sty": async () => (await import("./tex-assets/texmf/needspace.sty?raw")).default,
  "paracol.sty": async () => (await import("./tex-assets/texmf/paracol.sty?raw")).default,
};

function getRequestedTexFiles(source: string): string[] {
  const uncommentedSource = source.replace(/(^|[^\\])%[^\r\n]*/gm, "$1");
  const requestedFiles = new Set<string>();
  const packageCommand = /\\(usepackage|RequirePackage|documentclass|LoadClass)\s*(?:\[[^\]]*\]\s*)?\{([^}]+)\}/gi;

  for (const match of uncommentedSource.matchAll(packageCommand)) {
    const extension = /^(?:documentclass|LoadClass)$/i.test(match[1]) ? "cls" : "sty";
    for (const name of match[2].split(",").map((part) => part.trim())) {
      if (/^[a-zA-Z0-9._-]+$/.test(name)) requestedFiles.add(`${name}.${extension}`);
    }
  }

  if (/\\usepackage\s*\[[^\]]*\bdvipsnames\b[^\]]*\]\s*\{[^}]*\bxcolor\b/i.test(uncommentedSource)) {
    requestedFiles.add("dvipsnam.def");
  }
  if (requestedFiles.has("bookmark.sty")) requestedFiles.add("bkm-xetex.def");
  if (requestedFiles.has("carlito.sty")) {
    requestedFiles.add("ifxetex.sty");
    requestedFiles.add("ifluatex.sty");
  }

  return [...requestedFiles];
}

const texAssetsUrl = "https://cdn.jsdelivr.net/npm/glyphtex-engine@0.1.7/wasm";
const texAssetCacheName = "latex-editor-tex-assets-v1";

interface CompileRequest {
  type: "compile";
  id: number;
  source: string;
  entry: string;
}

interface WorkerMessage {
  type: "status" | "result" | "failure";
  id?: number;
  message?: string;
  status?: string;
  diagnostics?: Array<{
    severity: string;
    file: string | null;
    line: number | null;
    message: string;
  }>;
  missingFiles?: string[];
  unsupportedFiles?: string[];
  pdf?: ArrayBuffer;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let enginePromise: Promise<TexEngineInstance> | undefined;
let packIndexPromise: Promise<PackIndex> | undefined;
let texAssetCachePromise: Promise<Cache | undefined> | undefined;
const installedPacks = new Set<string>();
const installedLocalTexFiles = new Set<string>();
let installedCarlitoFonts = false;
let pendingRequest: CompileRequest | undefined;
let processing = false;

function reportStatus(id: number, message: string) {
  scope.postMessage({ type: "status", id, message } satisfies WorkerMessage);
}

async function fetchBytes(url: string, expectedSize?: number): Promise<Uint8Array> {
  if (typeof caches !== "undefined") {
    texAssetCachePromise ??= caches.open(texAssetCacheName).catch((error: unknown) => {
      console.warn("TeX asset caching is unavailable; downloads will not persist.", error);
      return undefined;
    });
    const cache = await texAssetCachePromise;
    if (cache) {
      try {
        const cached = await cache.match(url);
        if (cached) {
          const bytes = new Uint8Array(await cached.arrayBuffer());
          if (expectedSize === undefined || bytes.byteLength === expectedSize) return bytes;
          await cache.delete(url);
        }
      } catch (error) {
        console.warn("Could not read the cached TeX asset; downloading it again.", error);
      }
    }
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load compiler asset (${response.status} ${response.statusText}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (expectedSize !== undefined && bytes.byteLength !== expectedSize) {
    throw new Error(`The downloaded TeX asset has an unexpected size (${bytes.byteLength} bytes; expected ${expectedSize}).`);
  }

  if (typeof caches !== "undefined") {
    const cache = await texAssetCachePromise;
    if (cache) {
      try {
        await cache.put(url, new Response(bytes.slice().buffer));
      } catch (error) {
        console.warn("Could not persist the downloaded TeX asset in browser storage.", error);
      }
    }
  }

  return bytes;
}

async function getEngine(id: number): Promise<TexEngineInstance> {
  if (!enginePromise) {
    enginePromise = (async () => {
      reportStatus(id, "Starting browser LaTeX engine…");
      const wasmResponse = await fetch(wasmUrl);
      if (!wasmResponse.ok) {
        throw new Error(`Could not load WebAssembly compiler (${wasmResponse.status}).`);
      }
      const engine = await TexEngine.load(wasmResponse);
      reportStatus(id, "Loading TeX Live bundle…");
      const bundle = await fetchBytes(bundleUrl);
      engine.addFiles(await unpackTarGz(bundle));
      return engine;
    })();
  }
  return enginePromise;
}

async function installMissingLocalTexFiles(
  engine: TexEngineInstance,
  missingFiles: string[],
  diagnostics: string[],
  id: number,
): Promise<string[]> {
  const requestedFiles = new Set(missingFiles);

  for (const diagnostic of diagnostics) {
    const match = diagnostic.match(/File\s+[`'"]([^`'"]+\.(?:sty|def|fd|cls))['"`]/i);
    if (match?.[1]) requestedFiles.add(match[1].split(/[\\/]/).pop() ?? match[1]);
  }

  return installLocalTexFiles(engine, [...requestedFiles], id);
}

async function installLocalTexFiles(
  engine: TexEngineInstance,
  requestedFiles: string[],
  id: number,
): Promise<string[]> {
  const loaded: string[] = [];

  for (const file of requestedFiles) {
    const loadFile = localTexFileLoaders[file];
    if (!loadFile || installedLocalTexFiles.has(file)) continue;
    reportStatus(id, `Loading TeX compatibility file: ${file}…`);
    engine.addFile(file, await loadFile());
    installedLocalTexFiles.add(file);
    loaded.push(file);
  }

  const needsCarlitoFonts = requestedFiles.includes("carlito.sty")
    || requestedFiles.some((file) => /^Carlito-(?:Regular|Bold|Italic|BoldItalic)\.ttf(?:$|[/:])/i.test(file));
  if (needsCarlitoFonts && !installedCarlitoFonts) {
    reportStatus(id, "Loading Carlito font files…");
    for (const [name, url] of carlitoFontUrls) {
      engine.addFile(`fonts/truetype/google/carlito/${name}`, await fetchBytes(url));
    }
    installedCarlitoFonts = true;
    loaded.push("Carlito font files");
  }

  return loaded;
}

async function getPackIndex(): Promise<PackIndex> {
  if (!packIndexPromise) {
    packIndexPromise = fetchBytes(`${texAssetsUrl}/packs/packs-index.json`)
      .then((bytes) => parsePackIndex(JSON.parse(new TextDecoder().decode(bytes)) as unknown));
  }
  try {
    return await packIndexPromise;
  } catch (error) {
    packIndexPromise = undefined;
    throw error;
  }
}

async function installMissingPacks(
  engine: TexEngineInstance,
  missingFiles: string[],
  index: PackIndex,
  id: number,
): Promise<string[]> {
  const installed = [...installedPacks].map((packId) => {
    const definition = index.packs.find((pack) => pack.id === packId);
    return definition ? { id: definition.id, hash: definition.hash } : undefined;
  }).filter((pack): pack is { id: string; hash: string } => pack !== undefined);
  const { packs } = resolveMissing(index, missingFiles, installed);
  const loaded: string[] = [];

  for (const pack of packs) {
    if (!/^[a-z0-9-]+$/.test(pack.id)) {
      throw new Error(`Invalid TeX package set identifier: ${pack.id}`);
    }
    reportStatus(id, `Loading TeX package set: ${pack.label}…`);
    const bytes = await fetchBytes(`${texAssetsUrl}/packs/pack-${pack.id}.tar.gz`, pack.bytes);
    engine.addFiles(await unpackTarGz(bytes));
    installedPacks.add(pack.id);
    loaded.push(pack.label);
  }

  return loaded;
}

async function compile(request: CompileRequest) {
  try {
    const engine = await getEngine(request.id);
    const index = await getPackIndex();
    engine.addFile(request.entry, request.source);
    const declaredFiles = getRequestedTexFiles(request.source);
    if (declaredFiles.length > 0) {
      const localFiles = await installLocalTexFiles(engine, declaredFiles, request.id);
      const packages = await installMissingPacks(engine, declaredFiles, index, request.id);
      if (localFiles.length > 0 || packages.length > 0) {
        reportStatus(request.id, "Preparing declared TeX dependencies…");
      }
    }
    reportStatus(request.id, "Compiling document…");

    let result = engine.compile({ entry: request.entry, maxPasses: 4, keepLogs: true });
    for (let attempt = 0; attempt < 12 && result.missingFiles.length > 0; attempt += 1) {
      const localFiles = await installMissingLocalTexFiles(
        engine,
        result.missingFiles,
        result.diagnostics.map(({ message }) => message),
        request.id,
      );
      const packs = await installMissingPacks(engine, result.missingFiles, index, request.id);
      if (localFiles.length === 0 && packs.length === 0) break;
      reportStatus(request.id, "Re-running with required TeX packages…");
      result = engine.compile({ entry: request.entry, maxPasses: 4, keepLogs: true });
    }

    const installed = [...installedPacks].map((packId) => {
      const definition = index.packs.find((pack) => pack.id === packId);
      return definition ? { id: definition.id, hash: definition.hash } : undefined;
    }).filter((pack): pack is { id: string; hash: string } => pack !== undefined);
    const { unsupported } = resolveMissing(index, result.missingFiles, installed);
    const pdf = result.status === "failed" ? undefined : engine.pdf();
    const response: WorkerMessage = {
      type: "result",
      id: request.id,
      status: result.status,
      message: result.message ?? undefined,
      diagnostics: result.diagnostics.map(({ severity, file, line, message }) => ({
        severity,
        file,
        line,
        message,
      })),
      missingFiles: result.missingFiles,
      unsupportedFiles: unsupported,
      ...(pdf ? { pdf: pdf.slice().buffer } : {}),
    };
    scope.postMessage(response, pdf ? [response.pdf!] : []);
  } catch (error) {
    scope.postMessage({
      type: "failure",
      id: request.id,
      message: error instanceof Error ? error.message : String(error),
    } satisfies WorkerMessage);
  }
}

async function processPendingRequests() {
  if (processing) return;
  processing = true;
  while (pendingRequest) {
    const request = pendingRequest;
    pendingRequest = undefined;
    await compile(request);
  }
  processing = false;
}

scope.onmessage = (event: MessageEvent<CompileRequest>) => {
  pendingRequest = event.data;
  void processPendingRequests();
};
