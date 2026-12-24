// The small part of Prism this plugin uses.
declare module 'prismjs/components/prism-core' {
  export type Token = { type: string; alias?: string | string[]; content: TokenStream };
  export type TokenStream = string | Token | Array<string | Token>;
  export type Grammar = object;
  const Prism: {
    manual: boolean;
    languages: Record<string, Grammar>;
    tokenize(code: string, grammar: Grammar): Array<string | Token>;
    hooks: { run(name: string, env: object): void };
  };
  export default Prism;
}
declare module 'prismjs/components/*';
