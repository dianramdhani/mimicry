import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi
} from "vitest";

import { formatError, getExitCode, runCli } from "../../src/cli.js";
import { MimicryError } from "../../src/core/errors.js";

describe("CLI Foundation", () => {
  let logSpy: MockInstance;
  let errorSpy: MockInstance;
  let stdoutWriteSpy: MockInstance;
  let stderrWriteSpy: MockInstance;

  beforeEach(() => {
    logSpy = vi
      .spyOn(console, "log")
      .mockImplementation(() => {}) as unknown as MockInstance;
    errorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {}) as unknown as MockInstance;
    stdoutWriteSpy = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true) as unknown as MockInstance;
    stderrWriteSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true) as unknown as MockInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exits with 0 when help is requested", async () => {
    const code = await runCli(["--help"]);
    expect(code).toBe(0);
    expect(stdoutWriteSpy).toHaveBeenCalled();
  });

  it("exits with 0 when version is requested", async () => {
    const code = await runCli(["--version"]);
    expect(code).toBe(0);
    expect(stdoutWriteSpy).toHaveBeenCalled();
  });

  it("returns 2 for unknown commands or options", async () => {
    const code = await runCli(["--invalid-option"]);
    expect(code).toBe(2);
    expect(stderrWriteSpy).toHaveBeenCalled();
  });

  it("supports --json mode on error", async () => {
    const code = await runCli(["--invalid-option", "--json"]);
    expect(code).toBe(2);

    expect(logSpy).toHaveBeenCalled();
    const printed = JSON.parse(logSpy.mock.calls[0][0]);
    expect(printed).toEqual({
      ok: false,
      command: "--invalid-option",
      error: {
        code: "INVALID_ARGUMENT",
        message: expect.stringContaining("unknown option")
      }
    });
  });

  it("supports --quiet mode", async () => {
    const code = await runCli(["--invalid-option", "--quiet"]);
    expect(code).toBe(2);
    expect(stderrWriteSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});

describe("CLI helper functions", () => {
  it("getExitCode maps MimicryErrors correctly", () => {
    expect(getExitCode(new MimicryError("STORY_NOT_LINKED", "err"))).toBe(1);
    expect(getExitCode(new MimicryError("INVALID_FIGMA_URL", "err"))).toBe(2);
    expect(getExitCode(new MimicryError("MISSING_FIGMA_TOKEN", "err"))).toBe(3);
    expect(getExitCode(new MimicryError("UNEXPECTED_ERROR", "err"))).toBe(4);
    expect(getExitCode(new Error("generic"))).toBe(4);
  });

  it("formatError formats errors correctly", () => {
    const mimicryErr = new MimicryError("STORY_NOT_LINKED", "err message");
    expect(formatError(mimicryErr)).toEqual({
      code: "STORY_NOT_LINKED",
      message: "err message"
    });

    const genericErr = new Error("generic message");
    expect(formatError(genericErr)).toEqual({
      code: "UNEXPECTED_ERROR",
      message: "generic message"
    });
  });
});
