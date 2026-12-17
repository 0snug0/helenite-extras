# Website usage

Shows the sites you use and, for Reddit, the posts you open and vote on. It only reads and writes files in the vault's `Website Usage` folder, which the [usage tracker extension](../../../browser-extensions/usage-tracker/README.md) fills. The plugin declares `permissions: ["fs:vault"]` and no `net:*`.

- **Overview:** active time per site, Daily badge for a site used on 5 of the last 7 days, range selector. Header icons: insights, pause, settings.
- **Site page:** per-day time for any site; for Reddit, each post with your action, filters by action and subreddit, and a delete icon (asks first).
- **Insights:** opened, liked and disliked counts, liked per month, top subreddits and link domains. The download icon writes `Year in review <period>.md` and a CSV of the posts into the folder.
- **Settings:** pause, detail sites, never-record sites (saved to `_config.json`), delete older than N days, delete everything (asks first), setup steps.

The JSONL files are the store; delete lines by hand if you like. Back and Forward walk overview, site and insights.
