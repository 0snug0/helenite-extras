// What a Helenite app's `api` answers the same way everywhere it runs: in the Mac app, and online at a Helenite address.
// For the JSDoc or TypeScript of an app: `import type { VisitorApi } from "@helenite/types/app-api"`.

/** Who has the app open. */
export interface Visitor {
  /** Their email address. Null when nobody is signed in, or when it is not known, such as after joining by an invite link. */
  email: string | null;
  /** Whether the app is theirs. */
  owner: boolean;
}

export interface VisitorApi {
  /**
   * Who has the app open now. It always answers and never rejects.
   *
   * - **At a Helenite address:** the visitor who signed in.
   * - **In the Mac app:** the Helenite account's email, or null without one, and `owner: true`. `owner` is false for an app
   *   whose database someone else gave a code for.
   * - **Anywhere else, or with nobody signed in:** `{ email: null, owner: false }`.
   *
   * An older Mac app does not have it yet: check `typeof api.visitor === "function"`.
   */
  visitor(): Promise<Visitor>;
}
