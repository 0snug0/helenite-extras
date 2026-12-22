// Plays a part of the script line by line with the demos' player. `shown` is the number of the last line reached; a
// part already played to its end stays shown, and with reduced motion nothing plays.
import { createPlayer } from "@helenite/demos";
import { useEffect, useRef, useState } from "preact/hooks";

/** Whether the script shows at once: the visitor asks for less motion, or the page cannot say (a build). */
export const still = () => typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `part` names what plays ("" for nothing), `delays` its lines' times; `onEnd(part)` after the last. */
export function usePlayed(part, delays, onEnd) {
	const [at, setAt] = useState({ part: "", index: 0 });
	const done = useRef(new Set());
	const end = useRef(onEnd);
	end.current = onEnd;
	const playing = part && !done.current.has(part) && !still() ? part : "";
	useEffect(() => {
		if (!playing) return undefined;
		setAt({ part: playing, index: 0 });
		const player = createPlayer({
			steps: delays.map((ms) => ({ ms })),
			loop: false,
			onChange: ({ index }) => setAt({ part: playing, index }),
			onEnd: () => { done.current.add(playing); setAt({ part: "", index: 0 }); end.current?.(playing); },
		});
		return () => player.destroy();
	}, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
	return { playing, shown: at.part === playing ? at.index : 0, reset: () => done.current.clear() };
}
