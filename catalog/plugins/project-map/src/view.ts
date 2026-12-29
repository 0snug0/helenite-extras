// The "Project map" view. The project filter, the picked dot and the hidden kinds are view state, so Back and Forward
// walk them. The day of a replay is not: it always ends at now.
import { ItemView, setTooltip, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { KINDS, neighbours, type Dot, type Graph, type Kind } from './graph';
import { settle, type Places, type Point } from './layout';
import { daysOf, statusAt, stepMs } from './replay';
import type { AgentStatus } from './running';
import { Stage } from './stage';
import { clearStatusBar } from './status-bar';
import type { Scene } from './paint';

export const VIEW_TYPE = 'project-map';
/** The empty map's one line. */
const EMPTY = 'Nothing is joined yet. Tickets, sessions and linked notes show up here.';

export interface State {
  /** Default: the open project. */
  scope?: 'all';
  /** The picked dot's key. */
  pick?: string;
  hide?: Kind[];
}

export interface MapHost {
  graph(all: boolean): Graph;
  /** Whether other projects have tickets to show. */
  hasOthers(): boolean;
  projectName(): string;
  live(d: Dot): AgentStatus | undefined;
  places(all: boolean): Places;
  keep(all: boolean, places: Places): void;
  open(d: Dot): Promise<void>;
}

const KIND_BUTTONS: Record<Kind, { icon: string; label: string }> = {
  ticket: { icon: 'ticket', label: 'Tickets' },
  session: { icon: 'bot', label: 'Sessions' },
  note: { icon: 'file-text', label: 'Notes' },
};

/** The names the board gives them. */
const STATUS: Record<string, string> = {
  backlog: 'Backlog', ready: 'Ready', preparing: 'Preparing', 'eng-ready': 'Engineering Ready', doing: 'Doing',
  testing: 'Testing', review: 'Needs you', done: 'Done', dropped: 'Dropped',
};

const readState = (s: any): State => {
  const hide = KINDS.filter((k) => Array.isArray(s?.hide) && s.hide.includes(k));
  return {
    ...(s?.scope === 'all' ? { scope: 'all' as const } : {}),
    ...(typeof s?.pick === 'string' && s.pick ? { pick: s.pick } : {}),
    ...(hide.length ? { hide } : {}),
  };
};

interface Parts {
  filter: HTMLElement;
  tools: HTMLElement;
  kinds: Map<Kind, ReturnType<typeof ui.button>>;
  stage: Stage;
  over: HTMLElement;
  card: HTMLElement;
  bar: HTMLElement;
  play: HTMLElement;
  slider: HTMLInputElement;
  date: HTMLElement;
}

export class ProjectMapView extends ItemView {
  private state: State = {};
  private parts: Parts | null = null;
  private graph: Graph = { dots: [], links: [] };
  private near: number[][] = [];
  private places: Point[] = [];
  private drawnScope: boolean | null = null;
  /** Counts the layouts, so one that a newer one overtook stops. */
  private run = 0;
  private days: number[] = [];
  /** The day of the replay, an index into `days`. Null is live. */
  private day: number | null = null;
  private playing = 0;
  private narrow = false;
  private clear: ReturnType<typeof clearStatusBar> | null = null;

  constructor(leaf: WorkspaceLeaf, private host: MapHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Project map';
  }
  getIcon(): string {
    return 'waypoints';
  }

  getState(): Record<string, unknown> {
    return { ...this.state };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.state = readState(state);
    void this.refresh();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    const root = this.contentEl;
    root.empty();
    root.addClass('project-map-view');
    const top = ui.toolbar(root.createDiv({ cls: 'project-map-top' }), { label: 'Map' });
    const filter = top.createDiv({ cls: 'project-map-filter' });
    const tools = top.createDiv({ cls: 'project-map-tools' });
    const kinds = new Map(KINDS.map((k) => [k, ui.button(tools, { variant: 'icon', ...KIND_BUTTONS[k], pressed: true, onClick: () => this.toggle(k) })]));
    ui.button(tools, { variant: 'icon', icon: 'scan', label: 'Fit to tab', onClick: () => this.parts?.stage.fit() });
    const field = root.createDiv({ cls: 'project-map-stage' });
    const stage = new Stage(field, (i) => this.pick(i));
    const over = field.createDiv({ cls: 'project-map-over' });
    const card = field.createDiv({ cls: 'project-map-card' });
    const bar = root.createDiv({ cls: 'project-map-bar' });
    const play = bar.createDiv();
    const slider = ui.slider(bar, { min: 0, max: 1, value: 1, label: 'Day', onChange: (v) => this.toDay(v, true) });
    const date = bar.createSpan({ cls: 'project-map-date' });
    this.parts = { filter, tools, kinds, stage, over, card, bar, play, slider, date };
    this.drawPlay();
    const watch = ui.watchPane(root, () => this.look());
    this.narrow = watch.pane.compact;
    this.register(() => watch.stop());
    this.clear = clearStatusBar(bar);
    this.register(() => this.clear?.stop());
    this.registerEvent(this.app.workspace.on('css-change', () => this.parts?.stage.restyle()));
    void this.refresh();
  }

  async onClose(): Promise<void> {
    this.run++;
    this.stop();
    this.parts?.stage.destroy();
    this.parts = null;
  }

  onResize(): void {
    this.clear?.measure();
    this.look();
  }

  private look(): void {
    const narrow = ui.paneContext(this.contentEl).compact;
    if (narrow === this.narrow) return;
    this.narrow = narrow;
    this.draw();
  }

  private go(change: Partial<State>): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state: readState({ ...this.state, ...change }) as Record<string, unknown> });
  }

  private toggle(kind: Kind): void {
    const hide = this.state.hide ?? [];
    this.go({ hide: hide.includes(kind) ? hide.filter((k) => k !== kind) : [...hide, kind] });
  }

  private pick(i: number): void {
    const key = this.graph.dots[i]?.key;
    const next = key === this.state.pick ? undefined : key;
    if (next !== this.state.pick) this.go({ pick: next });
  }

  /** Reads everything again, finds a place for what is new, and draws. */
  async refresh(): Promise<void> {
    if (!this.parts) return;
    const run = ++this.run;
    const all = this.state.scope === 'all';
    const graph = this.host.graph(all);
    const before = this.host.places(all);
    const switched = this.drawnScope !== all;
    let places = graph.dots.every((d) => before.has(d.key)) ? before : null;
    if (!places) {
      // The map so far stays while new dots find their place; with nothing to show yet, say it is on its way.
      if (switched) {
        this.parts.stage.show(null);
        this.parts.card.empty();
        this.parts.over.empty();
        ui.loadingState(this.parts.over, 'Drawing the map');
      } else this.draw();
      places = await settle(graph, before, () => run !== this.run || !this.parts);
      if (!places || run !== this.run || !this.parts) return;
      this.host.keep(all, places);
    }
    this.graph = graph;
    this.near = neighbours(graph);
    this.places = graph.dots.map((d) => places.get(d.key)!);
    this.drawnScope = all;
    const live = this.day === null;
    this.days = daysOf(graph.dots, Date.now());
    if (!live) this.day = Math.min(this.day!, this.days.length - 1);
    this.draw();
    if (switched) this.parts.stage.fit();
  }

  /** Draws what is known, with no reading: for a new day, a session's status or another width. */
  draw(): void {
    const parts = this.parts;
    if (!parts || this.drawnScope === null) return;
    const { dots } = this.graph;
    const empty = !dots.length;
    const hide = this.state.hide ?? [];
    const until = this.day === null ? Infinity : this.days[this.day]!;
    const shown = dots.map((d) => !hide.includes(d.kind) && d.at < until);
    const found = this.state.pick ? dots.findIndex((d) => d.key === this.state.pick) : -1;
    const pick = found >= 0 && shown[found] ? found : -1;
    const scene: Scene = {
      graph: this.graph,
      places: this.places,
      shown,
      status: (d) => this.status(d),
      live: (d) => (this.day === null ? this.host.live(d) : undefined),
      lit: pick >= 0 ? new Set([pick, ...this.near[pick]!]) : null,
      pick,
      narrow: this.narrow,
    };
    parts.stage.show(empty ? null : scene);
    parts.stage.canvas.setAttribute('aria-label', this.summary(shown));
    parts.over.empty();
    if (empty) ui.emptyState(parts.over, EMPTY);
    parts.tools.toggle(!empty);
    parts.bar.toggle(!empty);
    for (const [k, b] of parts.kinds) b.setPressed(!hide.includes(k));
    this.drawFilter(parts.filter);
    this.drawCard(parts.card, pick, shown);
    this.drawDay(parts);
  }

  private status(d: Dot): string {
    return this.day === null ? d.ticket!.status : statusAt(d.ticket!, this.days[this.day]!);
  }

  private summary(shown: readonly boolean[]): string {
    const count = (k: Kind): number => this.graph.dots.filter((d, i) => shown[i] && d.kind === k).length;
    return `Map of ${count('ticket')} tickets, ${count('session')} sessions and ${count('note')} notes`;
  }

  private drawFilter(el: HTMLElement): void {
    const all = this.state.scope === 'all';
    const show = all || this.host.hasOthers();
    const now = show ? `${all} ${this.host.projectName()}` : '';
    // Only when it changes: drawn again it would lose the keyboard's focus.
    if (el.dataset.now === now) return;
    el.dataset.now = now;
    el.empty();
    el.toggle(show);
    if (show) ui.projectFilter(el, { project: this.host.projectName(), value: all ? 'all' : 'this', onChange: (v) => this.go({ scope: v === 'all' ? 'all' : undefined }) });
  }

  private drawCard(el: HTMLElement, pick: number, shown: readonly boolean[]): void {
    const d = this.graph.dots[pick];
    const words = d ? [this.words(d), this.links(pick, shown)].join(' · ') : '';
    const now = d ? `${d.key}|${d.title}|${words}` : '';
    if (el.dataset.now === now) return;
    el.dataset.now = now;
    el.empty();
    el.toggle(!!d);
    if (!d) return;
    const text = el.createDiv({ cls: 'project-map-card-text' });
    setTooltip(text.createEl('b', { text: d.title }), d.title);
    text.createEl('small', { text: words });
    ui.button(el, { variant: 'icon', icon: 'arrow-up-right', label: 'Open', onClick: () => void this.host.open(d) });
  }

  private links(i: number, shown: readonly boolean[]): string {
    const n = this.near[i]!.filter((x) => shown[x]).length;
    return `${n} ${n === 1 ? 'link' : 'links'}`;
  }

  private words(d: Dot): string {
    if (d.kind === 'ticket') return STATUS[this.status(d)] ?? this.status(d);
    if (d.kind === 'note') return 'Note';
    const live = this.day === null ? this.host.live(d) : undefined;
    return live === 'busy' ? 'Working now' : live === 'waiting' ? 'Waiting for you' : 'Session';
  }

  private drawDay({ slider, date }: Parts): void {
    const last = this.days.length - 1;
    const at = this.day ?? last;
    slider.max = String(Math.max(1, last));
    slider.disabled = last < 1;
    slider.value = String(last < 1 ? 1 : at);
    // The part draws the track's filled side when it hears an input.
    this.quiet = true;
    slider.dispatchEvent(new Event('input'));
    this.quiet = false;
    const end = new Date((this.days[at] ?? Date.now()) - 1);
    const year = end.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const };
    const text = this.day === null ? 'Today' : end.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...year });
    date.setText(text);
    slider.setAttribute('aria-valuetext', text);
  }
  private quiet = false;

  private drawPlay(): void {
    const el = this.parts!.play;
    const focus = el.contains(el.ownerDocument.activeElement);
    el.empty();
    const b = this.playing
      ? ui.button(el, { variant: 'icon', icon: 'pause', label: 'Pause', onClick: () => this.stop() })
      : ui.button(el, { variant: 'icon', icon: 'play', label: 'Replay', onClick: () => this.play() });
    if (focus) b.el.focus();
  }

  /** The last day is now, where the map is live. */
  private toDay(n: number, byHand = false): void {
    if (this.quiet) return;
    if (byHand) this.stop();
    this.day = n >= this.days.length - 1 ? null : Math.max(0, n);
    this.draw();
  }

  private play(): void {
    if (this.days.length < 2) return;
    // A picked dot would keep the rest dim.
    if (this.state.pick) this.go({ pick: undefined });
    if (this.day === null) this.toDay(0);
    this.playing = window.setInterval(() => {
      this.toDay((this.day ?? this.days.length) + 1);
      if (this.day === null) this.stop();
    }, stepMs(this.days.length));
    this.drawPlay();
  }

  private stop(): void {
    if (!this.playing) return;
    window.clearInterval(this.playing);
    this.playing = 0;
    if (this.parts) this.drawPlay();
  }
}
