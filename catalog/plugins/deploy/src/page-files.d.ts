// Text files build.config.mjs puts into main.js.
declare module 'page:*' {
  const text: string;
  export default text;
}
// What Supabase fetches itself when a function is put online.
declare module 'npm:*' {
  const it: any;
  export default it;
}
