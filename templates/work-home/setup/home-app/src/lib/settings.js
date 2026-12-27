// Every folder, note type and frontmatter field the app reads. The defaults are the template vault's; a vault sets its
// own in .helenite/apps/home/settings.json (flat { name: value }, read when the app opens). app.md declares the same
// names with the same defaults, and its vault.read globs must cover the folders.
export const DEFAULTS = {
	// folders and files
	meetingsFolder: "Meetings",
	accountsFolder: "Accounts",
	emailFolder: "Inbox/Email",
	draftsEmailFolder: "Inbox/Email/Open",
	chatFolder: "Inbox/Slack/Open",
	reviewsFolder: "Reviews",
	scheduleNote: "System/Schedule.md",
	scheduleJson: "System/State/.schedule-today.json",
	scheduleEventsFile: "System/State/.schedule-week.json",
	requestsFolder: "System/Requests",
	// note types and kinds
	typeField: "Type",
	meetingType: "Meeting",
	emailType: "Email",
	chatType: "Slack",
	kindField: "Kind",
	composeKind: "compose",
	statusField: "Status",
	// meeting fields
	meetingDateField: "Date",
	eventIdField: "Event-id",
	titleField: "Alias",
	accountField: "Account",
	accountStatusField: "Account-Status",
	partOfField: "Part-Of",
	partKeptField: "Part-Kept",
	partsDays: 21,
	// prep notes (under the accounts folder)
	prepType: "Prep",
	prepMeetingField: "Meeting",
	// draft and email fields
	draftTitleField: "Source-Task",
	subjectField: "Subject",
	emailToField: "Reply-To",
	chatToField: "To",
	dueField: "Due",
	sourceField: "Source-Note",
	fromField: "From",
	receivedField: "Received",
	priorityField: "Priority",
	reasonField: "Reason",
	// review
	reviewSection: "Summary",
	// the schedule's time grid and meeting types (domains: comma-separated, or a list in settings.json)
	hourHeight: 120,
	multiDayCount: 3,
	internalDomains: "",
	partnerDomains: "",
	// optional sections and words
	customerColumns: "",
	chatLabel: "Slack",
	bridgeHelp: "Install the Work Bridge plugin in this project and turn it on in Settings, Community plugins. It serves the requests in System/Requests.",
};

/** The settings in effect: the defaults with the vault's values over them (an empty value keeps the default). */
export function readSettings(given = {}) {
	const out = { ...DEFAULTS };
	for (const [k, v] of Object.entries(given ?? {})) {
		if (!(k in DEFAULTS) || v === undefined || v === null || v === "") continue;
		out[k] = typeof DEFAULTS[k] === "number" ? Number(v) || DEFAULTS[k] : String(v);
	}
	return out;
}

/** A folder setting as a glob for every note under it. */
export const notesIn = (folder) => `${String(folder).replace(/\/+$/, "")}/**/*.md`;
