// `<Video src label>`: a video behind its poster, which starts only when its play button is pressed. On the web it plays
// in place. In Helenite the app may not reach the network, so the button opens the file in a browser tab. The poster is
// built into view.js; the kit has no video part, so the frame around it is this site's own (src/style.css).
import { useContext, useState } from "preact/hooks";
import { button } from "@helenite/ui-kit";
import poster from "../../../../docs/brand/intro/poster.png?inline";
import { Part } from "../site/Part.jsx";
import { SiteContext, linkButton } from "../site/sections.jsx";

/** The data scripts/build-web.mjs puts in each page of the web export; an app frame in Helenite has none. */
const onWeb = () => document.getElementById("helenite-web") !== null;

export function Video({ src, label, alt }) {
	const site = useContext(SiteContext);
	const [state, setState] = useState("poster"); // "poster", "playing" or "failed"
	const play = () => (onWeb() ? setState("playing") : site.follow(src));
	return (
		<div class="hsite-demo hsite-video-part">
			<div class="hsite-video">
				{state === "playing"
					? <video src={src} poster={poster} controls autoplay playsinline aria-label={alt} onError={() => setState("failed")} />
					: <img src={poster} alt={alt} width="1920" height="1080" />}
				{state === "poster" && <Part draw={(el) => {
					const b = button(el, { icon: "play", label, variant: "primary", onClick: play });
					b.el.classList.add("hsite-play");
					b.el.dataset.href = src; // a plain link to the file where the page has no script
				}} deps={[src, label, site]} />}
			</div>
			{state === "failed" && <Part draw={(el) => { linkButton(el, { text: "Open the video", href: src, icon: "arrow-up-right" }, site).el.classList.add("hsite-more"); }} deps={[src, site]} />}
		</div>
	);
}
