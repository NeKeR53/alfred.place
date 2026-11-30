import { analyserExecution } from "../lib/analyse";

export default async function (input: { instance?: string; execution?: string }) {
  return analyserExecution(input);
}
