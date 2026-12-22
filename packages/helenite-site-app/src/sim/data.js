// The simulator's made-up vault and script. No real names, nothing from a real vault, nothing fetched.

export const BOOKS = [
	{ id: "orchard", file: "Books/The Quiet Orchard", title: "The Quiet Orchard", status: "reading", rating: 4, text: "A family keeps an old orchard going through one long summer." },
	{ id: "boats", file: "Books/Small Boats", title: "A Year of Small Boats", status: "next", rating: 3, text: "Twelve months of rowing, one short chapter for each." },
	{ id: "moss", file: "Books/Moss", title: "Field Notes on Moss", status: "done", rating: 5, text: "How to look closely at something you usually step over." },
];

export const STATUSES = [{ value: "next", text: "Next" }, { value: "reading", text: "Reading" }, { value: "done", text: "Done" }];

export const IDEAS = { id: "ideas", file: "Ideas.md" };

export const TICKET = {
	title: "Add a reading list app",
	want: "Show the books in Books/ with their status (next, reading, done). Draw me a few designs first.",
};

export const DESIGNS = [
	{ id: "list", title: "List" },
	{ id: "shelf", title: "Shelf" },
	{ id: "board", title: "Board" },
];

/** The ready-made requests of the built app, in the order their buttons show. */
export const REQUESTS = [
	{ id: "rating", ask: "Add a rating", reply: "Added a rating to each book." },
	{ id: "unread", ask: "Show only unread", reply: "Finished books are hidden now." },
];

/** Every icon the simulator draws, so the web export (which ships only the icons drawn at build) has them all. */
export const ICONS = [
	"folder", "list-checks", "message-square", "book-open", "file-text", "play", "plus", "rotate-ccw",
	"folder-search", "circle-check", "git-merge", "loader-circle", "circle-help", "bot", "chevron-down", "chevron-right",
];
