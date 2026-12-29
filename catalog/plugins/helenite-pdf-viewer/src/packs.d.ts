// The files pdf.js needs, packed at build time (build.config.mjs).
declare module 'pack:*' {
  const base64: string;
  export default base64;
}
