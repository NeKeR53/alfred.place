# Brancher la messagerie sur une vraie source

Les pages ne lisent et n’écrivent les mails et l’agenda que par les fonctions du module. Aujourd’hui, ces fonctions
lisent des données d’exemple dans la base du module (`messagerie_mails`, `messagerie_evenements`). Pour brancher un
skill ou un connecteur (Gmail, Outlook, Google Agenda…), remplacer le corps de chaque fonction par l’appel à la
source, en gardant **la même entrée et la même sortie**. Les pages ne changent pas.

Les formes rendues sont dans `lib/types.ts`. Les dates sont en ISO 8601. Une adresse s’écrit `Nom <adresse>` ou
`adresse`.

## Mails

| Fonction | Entrée | Sortie | Rôle |
|---|---|---|---|
| `lister-dossiers` | — | `Dossier[]` | Dossiers et non-lus. Les ids `reception`, `suivis`, `envoyes`, `archives`, `corbeille` sont attendus ; d’autres dossiers s’ajoutent au menu. |
| `lister-mails` | `{ dossier, max? }` | `ResumeMail[]` | Mails d’un dossier, du plus récent au plus ancien. `priorite` : `urgent`, `important`, `normal`, `faible` ou `null` (pas encore trié). |
| `lire-mail` | `{ id }` | `{ mail: Mail \| null }` | Un mail avec son corps `html`. `null` : mail introuvable. |
| `modifier-mails` | `{ ids, action, priorite? }` | `{ modifies }` | `archiver`, `supprimer` (corbeille, ou définitif depuis la corbeille), `restaurer`, `lu`, `non-lu`, `suivre`, `ne-plus-suivre`, `priorite`. |
| `envoyer-mail` | `{ a, cc?, objet, corps, reponseA? }` | `{ id }` | Envoi. `corps` en texte ; `reponseA` : id du mail auquel on répond. |
| `trier-mails` | `{ tous? }` | `{ tries, parRegle, parIa, simples }` | Donne une priorité aux mails pas encore triés (tous avec `tous`). Règles de `messagerie_regles` d’abord, puis l’IA locale. À garder tel quel en général : il lit les mails par `lister-mails`. |

## Agenda

| Fonction | Entrée | Sortie | Rôle |
|---|---|---|---|
| `lister-evenements` | `{ jours? }` (2 par défaut) | `{ moi, evenements: Evenement[] }` | Réunions d’aujourd’hui et des jours suivants. `moi` : l’adresse de l’utilisateur, pour savoir qui organise. |
| `lister-contacts` | — | `Contact[]` | Personnes proposées à l’invitation. |
| `chercher-creneaux` | `{ obligatoires, facultatifs, duree, debut? }` | `{ creneaux: Creneau[] }` | 10 prochains créneaux où l’utilisateur et les obligatoires sont libres. Adresses séparées par des virgules ; `debut` : `AAAA-MM-JJ`. À brancher sur une recherche de disponibilités (free/busy). |
| `repondre-invitation` | `{ id, reponse }` | `{ id, reponse }` | `accepted`, `tentative`, `declined`. |
| `creer-reunion` | `{ titre, description?, debut, fin, lieu?, obligatoires?, facultatifs? }` | `{ id }` | Crée la réunion et envoie les invitations. |
| `supprimer-reunion` | `{ id }` | `{ id }` | Annule une réunion que l’utilisateur organise. |
| `relancer-participants` | `{ id, message? }` | `{ relances }` | Écrit aux invités sans réponse. |

## Enregistrements

Les enregistrements n’ont rien à brancher : ils passent par la reconnaissance vocale d’Alfred (`meetings` du SDK),
en arrière-plan. Une réunion arrêtée puis reprise garde un seul enregistrement : ses parties sont dans
`messagerie_parties`, dans l’ordre, et les pages les mettent bout à bout.

La réécoute lit le son par tranches (`meetings.audio`, `lib/lecteur.tsx`). Un Alfred plus ancien n’a pas cette
méthode : le bouton le dit, le reste de la page marche. « Exemple : revue du budget » (migration 0002,
`lib/enregistrement-exemple.ts`) montre la page avant le premier enregistrement ; il se supprime comme un autre.

- `arreter-enregistrement` : arrête l’enregistrement en cours (sert à la notification de fin de réunion).
- `surveiller-fin-reunion` (chaque minute) : à la fin prévue de la réunion, une notification propose d’arrêter.
- `purger-enregistrements` (toutes les 6 heures) : supprime ce qui dépasse la durée de conservation des Réglages.

## Quand la source change

Après une écriture, Alfred relit seul les états touchés (`touches` dans `module.json`). Si la source reçoit des
mails sans geste de l’utilisateur, les états `mails` et `dossiers` se relisent toutes les 2 minutes, l’agenda toutes
les 5 minutes (`refresh` dans `module.json`).
