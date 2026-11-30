import { analyserBuild } from "../lib/analyse";

export default async function (input: { instance?: string; job: string; build?: number; finiLe?: string }) {
  return analyserBuild(input);
}
