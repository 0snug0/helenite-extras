// Part of the TV page: the show panel and its release view are routes, so the tab's Back and Forward walk them and the app
// draws no Back of its own. The params are `id` (the show: its card key, tmdb or tvdb id), then `season` (a season number) or
// `episode` (a Sonarr episode id) for the release view of that season or episode.
//   c.openShowRoute(show)          the user opened a show: open the panel, then report { id }
//   c.closePanel()                 the user closed the panel: report {} (the list)
//   c.showReleases(show, scope)    the user opened a release view: report { id, season | episode }
//   c.applyRoute()                 draw what ctx.params names (Back, Forward, a deep link)
// A link is read-only: the panel opens by itself only when Sonarr already has the show (opening another show would add it to
// Sonarr), and an id that matches no show is ignored.
import lib from "./lib.js";

export function install(c) {
	const { state, ctx } = c;

	const paramsOf = (show, scope) => {
		if (!show) return {};
		const out = { id: show.key };
		if (scope?.episode) out.episode = String(scope.episode.id);
		else if (scope?.season != null) out.season = String(scope.season);
		return out;
	};
	const report = (show, scope) => ctx.go(ctx.id, paramsOf(show, scope));

	function openShowRoute(show) {
		if (c.busy()) return;
		c.openShow(show).then(() => applyView(show));
		report(show);
	}
	function closePanel() {
		if (state.grabbing) return;
		state.panel = null;
		c.draw();
		report(null);
	}
	function showReleases(show, scope) {
		if (!state.panel || c.panelBusy()) return;
		c.openReleases(show, scope);
		report(show, scope);
	}

	// The scope ctx.params names for the open panel, or null for its season list.
	function scopeOf(p) {
		const prm = ctx.params || {};
		if (prm.episode) { const e = p.episodes.find(x => String(x.id) === String(prm.episode)); return e ? { episode: e } : null; }
		if (prm.season != null && prm.season !== "") { const n = Number(prm.season); return p.episodes.some(e => e.seasonNumber === n) ? { season: n } : null; }
		return null;
	}
	const sameScope = (a, b) => (!a && !b) || (!!a && !!b && (a.episode ? b.episode?.id === a.episode.id : !b.episode && a.season === b.season));

	function applyView(show) {
		const p = state.panel;
		if (!p || p.key !== show.key || p.phase !== "ready" || state.grabbing) return;
		const scope = scopeOf(p);
		if (sameScope(scope, p.view?.scope)) return;
		if (scope) { c.openReleases(show, scope); return; }
		Object.assign(p, { view: null, confirm: null, notice: null, error: null });
		c.draw();
	}

	let scrolledTo = null;
	function applyRoute() {
		const id = ctx.params?.id;
		state.focus = null;
		if (id == null || id === "") {
			scrolledTo = null;
			if (state.panel && !state.grabbing) state.panel = null;
			c.draw();
			return;
		}
		const known = !state.loading && !(state.error && state.series.length === 0);
		const shows = lib.buildShows(c.notes, state.series, state.queue, known, state.ids);
		const show = shows.find(s => s.key === String(id) || [s.tmdbId, s.tvdbId].some(x => x && String(x) === String(id)));
		if (!show) return;
		state.focus = show.key;
		if (state.panel?.key === show.key) applyView(show);
		else if (show.series && !state.grabbing) c.openShow(show).then(() => applyView(show));
		else c.draw();
		if (scrolledTo === String(id)) return;
		scrolledTo = String(id);
		const card = [...c.root.querySelectorAll(".dl-card")].find(el => el.dataset.showKey === show.key);
		card?.scrollIntoView?.({ block: "center" });
	}

	Object.assign(c, { openShowRoute, closePanel, showReleases, applyRoute });
}
