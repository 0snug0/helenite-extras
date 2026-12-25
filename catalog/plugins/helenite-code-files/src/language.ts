// The highlighting mode for a file, by its ending or its name. One with no mode here stays plain.
import type { StreamParser } from '@codemirror/language';
import { c, cpp, csharp, dart, java, kotlin, objectiveC, objectiveCpp, scala } from '@codemirror/legacy-modes/mode/clike';
import { clojure } from '@codemirror/legacy-modes/mode/clojure';
import { cmake } from '@codemirror/legacy-modes/mode/cmake';
import { css, less, sCSS } from '@codemirror/legacy-modes/mode/css';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { elm } from '@codemirror/legacy-modes/mode/elm';
import { erlang } from '@codemirror/legacy-modes/mode/erlang';
import { go } from '@codemirror/legacy-modes/mode/go';
import { groovy } from '@codemirror/legacy-modes/mode/groovy';
import { haskell } from '@codemirror/legacy-modes/mode/haskell';
import { javascript, typescript } from '@codemirror/legacy-modes/mode/javascript';
import { julia } from '@codemirror/legacy-modes/mode/julia';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { fSharp, oCaml } from '@codemirror/legacy-modes/mode/mllike';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { protobuf } from '@codemirror/legacy-modes/mode/protobuf';
import { python } from '@codemirror/legacy-modes/mode/python';
import { r } from '@codemirror/legacy-modes/mode/r';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { rust } from '@codemirror/legacy-modes/mode/rust';
import { sass } from '@codemirror/legacy-modes/mode/sass';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { standardSQL } from '@codemirror/legacy-modes/mode/sql';
import { stylus } from '@codemirror/legacy-modes/mode/stylus';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { html } from '@codemirror/legacy-modes/mode/xml';

type Mode = StreamParser<unknown>;

const BY_EXTENSION = new Map<string, Mode>(
  (
    [
      [typescript, 'ts tsx mts cts'], [javascript, 'js jsx mjs cjs'],
      [python, 'py'], [ruby, 'rb'], [go, 'go'], [rust, 'rs'], [swift, 'swift'], [java, 'java'], [kotlin, 'kt kts'],
      [scala, 'scala'], [groovy, 'groovy gradle'], [dart, 'dart'], [c, 'c h'], [cpp, 'cc cpp cxx hpp'],
      [objectiveC, 'm'], [objectiveCpp, 'mm'], [csharp, 'cs'], [perl, 'pl'], [lua, 'lua'], [r, 'r'], [julia, 'jl'],
      [standardSQL, 'sql'], [haskell, 'hs'], [elm, 'elm'], [oCaml, 'ml'], [fSharp, 'fs'], [clojure, 'clj'], [erlang, 'erl'],
      [shell, 'sh bash zsh env'], [powerShell, 'ps1'], [css, 'css'], [sCSS, 'scss'], [sass, 'sass'], [less, 'less'], [stylus, 'styl'],
      [html, 'html htm vue svelte astro'], [diff, 'diff patch'], [dockerFile, 'dockerfile'], [cmake, 'cmake'], [protobuf, 'proto'],
    ] as [Mode, string][]
  ).flatMap(([mode, endings]) => endings.split(' ').map((e) => [e, mode] as const)),
);

/** Names that say the language where the ending cannot. */
const BY_NAME = new Map<string, Mode>([
  ['dockerfile', dockerFile],
  ['containerfile', dockerFile],
  ['gemfile', ruby],
  ['rakefile', ruby],
]);

export function modeFor(name: string, extension: string): Mode | null {
  return BY_EXTENSION.get(extension.toLowerCase()) ?? BY_NAME.get(name.toLowerCase()) ?? null;
}
