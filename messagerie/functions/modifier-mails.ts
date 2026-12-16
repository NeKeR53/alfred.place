import { db } from "@alfred/sdk";

type Action = "archiver" | "supprimer" | "restaurer" | "lu" | "non-lu" | "suivre" | "ne-plus-suivre" | "priorite";

/**
 * Range ou marque des mails : archiver, supprimer (vers la corbeille ; définitif depuis la corbeille), restaurer
 * (vers la boîte de réception), lu, non-lu, suivre, ne-plus-suivre, priorite (avec « priorite »).
 */
export default async function (input: { ids: string[]; action: Action; priorite?: string | null }) {
  const ids = (input.ids ?? []).filter(Boolean);
  if (ids.length === 0) throw new Error("Aucun mail à modifier.");
  const marques = ids.map(() => "?").join(", ");
  let changes = 0;
  const executer = async (sql: string, params: (string | null)[] = []) => {
    changes += (await db.execute(`${sql} WHERE id IN (${marques})`, [...params, ...ids])).changes;
  };
  switch (input.action) {
    case "archiver":
      await executer("UPDATE messagerie_mails SET dossier = 'archives'");
      break;
    case "supprimer": {
      changes += (await db.execute(`DELETE FROM messagerie_mails WHERE dossier = 'corbeille' AND id IN (${marques})`, ids)).changes;
      await executer("UPDATE messagerie_mails SET dossier = 'corbeille'");
      break;
    }
    case "restaurer":
      await executer("UPDATE messagerie_mails SET dossier = 'reception'");
      break;
    case "lu":
      await executer("UPDATE messagerie_mails SET lu = 1");
      break;
    case "non-lu":
      await executer("UPDATE messagerie_mails SET lu = 0");
      break;
    case "suivre":
      await executer("UPDATE messagerie_mails SET suivi = 1");
      break;
    case "ne-plus-suivre":
      await executer("UPDATE messagerie_mails SET suivi = 0");
      break;
    case "priorite":
      await executer("UPDATE messagerie_mails SET priorite = ?", [input.priorite ?? null]);
      break;
    default:
      throw new Error(`Action inconnue : ${String(input.action)}.`);
  }
  return { modifies: changes };
}
