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
		expect(args).toContain("-an");
	});

	it("adds a sound file as an AAC track and cuts to the length asked for", () => {
		const args = encodeArgs("in.webm", "out.mp4", { inputArgs: ["-ss", "0.5"], audio: "sound.wav", seconds: 17.5 }).join(" ");
		expect(args).toContain("-ss 0.5 -i in.webm -i sound.wav -map 0:v:0 -map 1:a:0 -c:a aac");
		expect(args).toContain("-t 17.500");
		expect(args).not.toContain("-an");
	});
});
