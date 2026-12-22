// The encode step's FFmpeg arguments: what the committed videos are promised to be.
import { describe, expect, it } from "vitest";
import { encodeArgs } from "../scripts/encode.mjs";

describe("encodeArgs", () => {
	it("makes a fast-starting H.264 yuv420p file, with the input's own options before it", () => {
		const args = encodeArgs("frames/%04d.png", "out.mp4", { inputArgs: ["-framerate", "30"] });
		expect(args.join(" ")).toContain("-framerate 30 -i frames/%04d.png");
		expect(args.join(" ")).toContain("-c:v libx264");
		expect(args.join(" ")).toContain("-pix_fmt yuv420p -movflags +faststart");
		expect(args.at(-1)).toBe("out.mp4");
	});
});
