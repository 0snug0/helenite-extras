# 3D model viewer

Open an STL or 3MF file from your project in a tab. Nothing is loaded from the web.

- Drag to turn the model, scroll to zoom. A grid lies under it.
- The header has previous and next in the folder (the arrow keys too), and edges on and off. **Reset the view** is in More options.
- The line at the bottom gives the size (width, depth, height), the triangles, the file size and the place in the folder. An STL file is taken as millimetres; a 3MF file is shown in the unit it names.
- When the file changes, the model is drawn again from the same angle and zoom. A file that is only half written leaves the last model on screen.
- A model takes your theme's blue. A 3MF file's own colours and textures are kept.
- A damaged or empty file says so and offers **Open in default app**. A file over 100 MB asks before it is drawn.

It does not open `.scad`, `.blend`, `.step` or `.obj`, measure between points, or draw a model inside a note.

Built with [three.js](https://github.com/mrdoob/three.js) (MIT).
