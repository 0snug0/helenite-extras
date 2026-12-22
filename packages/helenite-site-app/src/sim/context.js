// The route and its `go`, from App.jsx to the simulator (the site renderer passes its sections neither).
import { createContext } from "preact";

export const SimContext = createContext({ route: {}, go: () => {} });
