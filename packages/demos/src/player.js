// The demo player: walks a list of timed steps and says which one is showing. It knows nothing of the page, so the
// component (Demo.jsx) and the tests drive it alike. A step is shown for its `ms`, then the next one; after the last
// the player starts again (`loop`) or stops there.
//
// Two things stop it. `pause()` is the reader's own (the play/pause button). A hold is the page's: the demo is off
// screen, or its tab is hidden. It plays only while it is neither paused nor held, and a hold never changes what the
// button shows.

/** How long a step shows when it does not say. */
export const STEP_MS = 1200;

/**
 * `createPlayer({ steps, loop, paused, index, onChange, onEnd, timers })`.
 * `onChange({ index, paused, playing })` runs on every change; `onEnd()` when a player that does not loop has shown its
 * last step. `timers` is `{ set, clear }` (setTimeout and clearTimeout by default).
 */
export function createPlayer({ steps, loop = true, paused = false, index = 0, onChange, onEnd, timers } = {}) {
	const count = steps?.length ?? 0;
	const set = timers?.set ?? ((fn, ms) => setTimeout(fn, ms));
	const clear = timers?.clear ?? ((id) => clearTimeout(id));
	const holds = new Set();
	const clamp = (i) => Math.min(Math.max(0, Math.trunc(i) || 0), Math.max(0, count - 1));
	let at = clamp(index);
	let stopped = paused;
	let timer = null;
	let dead = false;

	const playing = () => !dead && !stopped && holds.size === 0 && count > 0;
	const state = () => ({ index: at, paused: stopped, playing: playing() });
	const emit = () => onChange?.(state());

	function cancel() {
		if (timer !== null) clear(timer);
		timer = null;
	}
	/**
	 * Starts the current step's time again when the player should run, and stops it when it should not. A step that was
	 * stopped part way (a pause, a hold) is shown for its whole time again: nobody saw the rest of it.
	 */
	function arm() {
		cancel();
		if (!playing()) return;
		timer = set(next, steps[at].ms ?? STEP_MS);
	}
	function next() {
		timer = null;
		if (at < count - 1) at += 1;
		else if (loop) at = 0;
		else {
			stopped = true;
			emit();
			onEnd?.();
			return;
		}
		arm();
		emit();
	}
	function change(fn) {
		if (dead) return;
		const before = JSON.stringify(state());
		fn();
		arm();
		if (JSON.stringify(state()) !== before) emit();
	}

	arm();
	return {
		get index() { return at; },
		get paused() { return stopped; },
		get playing() { return playing(); },
		/** Plays on; from the last step of a player that does not loop, from the start. */
		play: () => change(() => {
			if (stopped && !loop && at === count - 1) at = 0;
			stopped = false;
		}),
		pause: () => change(() => { stopped = true; }),
		toggle() { return stopped ? this.play() : this.pause(); },
		/** Shows step `i` (kept inside the list); a playing step starts its time again. */
		seek: (i) => change(() => { at = clamp(i); }),
		/** Holds the player for `reason` ("offscreen", "hidden") while `on`, whatever the button says. */
		hold: (reason, on) => change(() => { if (on) holds.add(reason); else holds.delete(reason); }),
		destroy() {
			cancel();
			dead = true;
		},
	};
}
