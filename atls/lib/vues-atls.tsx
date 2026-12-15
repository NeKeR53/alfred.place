import { useAlfredState } from "@alfred/sdk";
import { Badge, Stack, Text } from "socle-ui";
import { TONS_JIRA, libelleEtat, tonEtat } from "./statuts";
import type { PageConfluenceDetail, PullRequestDetail, TicketJiraDetail } from "./types";
import { BoutonsElement, Commentaires, Element, EnTete, Faits, Personne, Quand, Texte, Trait, type Lecture } from "./vues-commun";

export const useTicketJira = (cle: string) => useAlfredState<TicketJiraDetail>("atls/ticket", { params: { cle } });
export const usePageConfluence = (id: string) => useAlfredState<PageConfluenceDetail>("atls/page", { params: { id } });
export const usePullRequest = (projet: string, depot: string, id: number) =>
  useAlfredState<PullRequestDetail>("atls/pull-request", { params: { projet, depot, id } });

export function VueTicketJira({ cle }: { cle: string }) {
  const t = useTicketJira(cle);
  const d = t.data;
  return (
    <Element
      lecture={t as Lecture}
      enTete={
        <EnTete
          repere={d ? `${d.cle} · ${d.type}${d.priorite ? ` · Priorité ${d.priorite.toLowerCase()}` : ""}` : cle}
          titre={d?.titre}
          badges={d ? [{ label: d.statut, tone: TONS_JIRA[d.categorie] ?? "neutral" }] : []}
        />
      }
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Assigné", value: <Personne nom={d.assigne} /> },
              { label: "Rapporteur", value: <Personne nom={d.rapporteur} /> },
              { label: "Créé", value: <Quand date={d.creeLe} /> },
              { label: "Mis à jour", value: <Quand date={d.majLe} /> },
            ]}
          />
          <Trait />
          <Texte markdown={d.description} vide="Pas de description." />
          <Trait />
          <Commentaires liste={d.commentaires ?? []} />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsTicketJira({ cle }: { cle: string }) {
  const t = useTicketJira(cle);
  return <BoutonsElement url={t.data?.url} lecture={t as Lecture} service="Jira" />;
}

export function VuePageConfluence({ id }: { id: string }) {
  const p = usePageConfluence(id);
  const d = p.data;
  return (
    <Element
      lecture={p as Lecture}
      enTete={<EnTete repere={d ? `Espace ${d.espace} · version ${d.version}` : `Page ${id}`} titre={d?.titre} />}
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Auteur", value: <Personne nom={d.auteur} /> },
              { label: "Modifiée", value: <Quand date={d.majLe} /> },
            ]}
          />
          <Trait />
          <Texte markdown={d.contenu} vide="Page vide." />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsPageConfluence({ id }: { id: string }) {
  const p = usePageConfluence(id);
  return <BoutonsElement url={p.data?.url} lecture={p as Lecture} service="Confluence" />;
}

export function VuePullRequest({ projet, depot, id }: { projet: string; depot: string; id: number }) {
  const pr = usePullRequest(projet, depot, id);
  const d = pr.data;
  return (
    <Element
      lecture={pr as Lecture}
      enTete={
        <EnTete
          repere={`${projet}/${depot} · pull request ${id}`}
          titre={d?.titre}
          badges={d ? [{ label: libelleEtat(d.etat), tone: tonEtat(d.etat) }] : []}
        />
      }
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Auteur", value: <Personne nom={d.auteur} /> },
              { label: "Branches", value: <Text>{`${d.source} → ${d.cible}`}</Text> },
              {
                label: "Relecteurs",
                value: d.relecteurs.length ? (
                  <Stack direction="row" gap={8} wrap>
                    {d.relecteurs.map((r) => (
                      <Badge key={r.nom} tone={r.approuve ? "success" : "pending"}>{`${r.nom}${r.approuve ? " · approuvé" : ""}`}</Badge>
                    ))}
                  </Stack>
                ) : (
                  <Text tone="muted">Aucun</Text>
                ),
              },
              { label: "Mise à jour", value: <Quand date={d.majLe} /> },
            ]}
          />
          <Trait />
          <Texte markdown={d.description} vide="Pas de description." />
          <Trait />
          <Commentaires liste={d.commentaires ?? []} />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsPullRequest({ projet, depot, id }: { projet: string; depot: string; id: number }) {
  const pr = usePullRequest(projet, depot, id);
  return <BoutonsElement url={pr.data?.url} lecture={pr as Lecture} service="Bitbucket" />;
}
