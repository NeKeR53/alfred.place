import { CONTACTS } from "../lib/agenda-exemple";
import type { Contact } from "../lib/types";

/** Les personnes à inviter : nom et adresse. Données d’exemple tant que la source n’est pas branchée. */
export default async function (): Promise<Contact[]> {
  return CONTACTS;
}
