// pdf.js, with everything it needs handed over from the plugin itself. Nothing is asked of the network, and scripts in
// a PDF never run: the engine that would run them is not built in.
import { PDFWorker, PasswordResponses, VerbosityLevel, getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import cmaps from 'pack:cmaps';
import fonts from 'pack:fonts';
import jbig2 from 'pack:jbig2';
import openjpeg from 'pack:openjpeg';
import workerCode from 'pack:worker';
import { lazyPack } from './pack';

const PACKS = { cmaps: lazyPack(cmaps), fonts: lazyPack(fonts), 'openjpeg.wasm': lazyPack(openjpeg), 'jbig2.wasm': lazyPack(jbig2) };

let workerUrl: Promise<string> | null = null;

/** One worker per open PDF, so closing its tab gives all of its memory back. */
async function startWorker(): Promise<Worker> {
  workerUrl ??= lazyPack(workerCode).get().then((files) => URL.createObjectURL(new Blob([...files.values()], { type: 'text/javascript' })));
  return new Worker(await workerUrl, { type: 'module', name: 'helenite-pdf-viewer' });
}

/** Called when the plugin is turned off. */
export function forgetPacks(): void {
  for (const pack of Object.values(PACKS)) pack.forget();
  void workerUrl?.then((url) => URL.revokeObjectURL(url));
  workerUrl = null;
}

/** Answers pdf.js when a PDF needs a character map, a font or a decoder. */
class BuiltInFiles {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const pack = kind === 'cMapUrl' ? PACKS.cmaps : kind === 'standardFontDataUrl' ? PACKS.fonts : PACKS[filename as 'jbig2.wasm'];
    const file = (await pack?.get())?.get(filename);
    if (!file) throw new Error(`${filename} is not built in`);
    // A copy: pdf.js may hand the bytes on to its worker.
    return file.slice();
  }
}

export interface OpenPdf {
  doc: PDFDocumentProxy;
  close(): void;
}

export interface OpenOptions {
  ownerDocument: Document;
  /** Asks for the password; `wrong` after one that did not fit. */
  onPassword(answer: (password: string) => void, wrong: boolean): void;
  signal: AbortSignal;
}

export async function openPdf(data: Uint8Array<ArrayBuffer>, o: OpenOptions): Promise<OpenPdf> {
  const port = await startWorker();
  const worker = PDFWorker.create({ port, verbosity: VerbosityLevel.ERRORS });
  const task = getDocument({
    data,
    worker,
    verbosity: VerbosityLevel.ERRORS,
    ownerDocument: o.ownerDocument as unknown as HTMLDocument,
    BinaryDataFactory: BuiltInFiles,
    useWorkerFetch: false,
    // Names only, never fetched: pdf.js wants an address before it asks for a file.
    cMapUrl: 'cmaps/',
    standardFontDataUrl: 'fonts/',
    wasmUrl: 'wasm/',
    enableXfa: false,
  });
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    o.signal.removeEventListener('abort', close);
    void task.destroy().catch(() => {}).finally(() => {
      worker.destroy();
      port.terminate();
    });
  };
  o.signal.addEventListener('abort', close);
  task.onPassword = (answer: (password: string) => void, reason: number) => o.onPassword(answer, reason === PasswordResponses.INCORRECT_PASSWORD);
  try {
    o.signal.throwIfAborted();
    const doc = await task.promise;
    o.signal.throwIfAborted();
    return { doc, close };
  } catch (e) {
    close();
    throw e;
  }
}
