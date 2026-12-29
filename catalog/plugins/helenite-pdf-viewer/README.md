# PDF viewer

Open a PDF from your project in a tab. Nothing is loaded from the web.

- Pages fit the width of the tab, and are no larger than printed. Zoom with the header buttons, `Cmd` `+` and `-`, or a pinch. `Cmd+0`, or **Fit to width** in More options, fits them again.
- Select text and copy it. `Cmd+A` then `Cmd+C` copies the text of the whole file.
- `Cmd+F` finds words, also without their accents. `Enter` and `Shift+Enter` go to the next and the one before. A scanned PDF has no text to find, and says so.
- A link in the PDF goes to its page, and Back returns. A web link opens like any other. Scripts in a PDF never run.
- `[[Guide.pdf#page=4]]` in a note opens the file at page 4. The tab keeps its page and zoom after a restart.
- When an agent or a program writes the file again, the new pages show at the same place. A half-written file leaves the old pages on screen.
- A PDF with a password asks for it each time. The password is not kept.
- A damaged or empty file says so and offers **Open in default app**.

It does not show a PDF inside a note, mark or comment, fill in forms, show thumbnails or a table of contents, or print.

Built with [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0). `dist/main.js` names the licences of the parts it holds.
