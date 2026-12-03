import type { Console } from "effect";

/** A console that keeps each line a logger writes, with the method it used. */
export const recordingConsole = () => {
  const lines: Array<readonly [method: string, line: string]> = [];
  const record = (method: string) => (line: string) => {
    lines.push([method, line]);
  };
  const recording: Console.Console = {
    ...console,
    info: record("info"),
    warn: record("warn"),
    error: record("error"),
  };
  return { console: recording, lines };
};
