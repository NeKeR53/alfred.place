import { meetings } from "@alfred/sdk";

/** Arrête l’enregistrement en cours (depuis la notification de fin de réunion). */
export default async function () {
  if (!(await meetings.recording())) return { arrete: false };
  await meetings.stop();
  return { arrete: true };
}
