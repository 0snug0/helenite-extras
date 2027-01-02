// Names and sizes of attached files. Pure.

/** A name from a stranger as a file name: no folders, no hidden file, nothing a file system refuses, and not too long. */
export function fileName(name: string): string {
  const last = name.normalize().split(/[\\/]/).pop()!;
  // Also the marks that turn text around, which make "exe.pdf" of "fdp.exe".
  const clean = last.replace(/[\p{Cc}\p{Cf}:*?"<>|#^[\]]/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '');
  if (!clean) return 'attachment';
  const dot = clean.lastIndexOf('.');
  const ending = dot > 0 ? clean.slice(dot).slice(0, 20) : '';
  return [...(dot > 0 ? clean.slice(0, dot) : clean)].slice(0, 80).join('').trim() + ending;
}

/** The name, with a number when there is such a file already. */
export function freeName(name: string, taken: (name: string) => boolean): string {
  if (!taken(name)) return name;
  const dot = name.lastIndexOf('.');
  const [stem, ending] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 2; ; n++) if (!taken(`${stem} ${n}${ending}`)) return `${stem} ${n}${ending}`;
}

export function sizeOf(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 999_500) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}
