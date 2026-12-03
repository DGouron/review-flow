---
name: review-orchestrated
description: Revue de code orchestrée (le tribunal) — un greffier tient le gate, quatre lots d'audit relisent dans des sessions neuves, une contradiction défend le code, un arbitre aveugle tranche, record_verdict compte. À adapter à votre projet.
---

# Revue de code orchestrée — le tribunal

Un skill, quatre façons de le lancer. Les audits, les règles et le rapport sont les mêmes dans chaque rôle ; seul change qui fait quoi.

| Comment la session démarre | Rôle | Section à suivre |
|----------------------------|------|------------------|
| `/<ce skill> <numéro> orchestre` | **Greffier** — ReviewFlow l'appelle ainsi quand `review.mode` vaut `orchestrated` | § *Greffier* |
| `/<ce skill> <numéro>` | **Greffier, seul** — `review.mode` vaut `single` | § *Greffier*, sans session de rôle |
| Un brief qui commence par `# Brief — Revue #<n> · lot <id>` | **Lot d'audit** | § *Lot* |
| Un brief qui commence par `# Brief — Revue #<n> · contradiction` | **Contradiction** | § *Contradiction* |
| Un brief qui commence par `# Brief — Revue #<n> · arbitre` | **Arbitre** | § *Arbitre* |

Les sessions de rôle (lots, contradiction, arbitre) démarrent à neuf : elles n'ont rien lu de la session du greffier, et leurs seuls outils sont Read, Glob, Grep et SendMessage. Pas de Bash, pas de MCP, aucune écriture. Tout ce qui écrit — commentaires inline, rapport, verdict — reste au greffier.

---

## Les règles que chaque rôle applique

### Sévérité — trois niveaux

| Niveau | Mot pour `record_verdict` | Signifie | Cas typiques |
|--------|---------------------------|----------|--------------|
| 🚨 Bloquant | `blocking` | Le merge est refusé tant que ce n'est pas corrigé | Un résultat faux sur une entrée réelle, une perte de données, une faille de sécurité, un contrat public cassé, un nouveau comportement sans aucun test, une règle écrite de l'équipe enfreinte |
| ⚠️ Important | `important` | À corriger dans cette pull request | Un cas limite non traité avec un déclencheur réaliste, un test qui ne peut pas échouer, une responsabilité dans la mauvaise couche, un nom qui dit autre chose que le code |
| 💬 Suggestion | `suggestion` | Facultatif, l'auteur décide | Un nom plus clair, une forme plus simple, un helper dupliqué |

**La sévérité se juge sur le changement tel qu'il est écrit.** « Si quelqu'un ajoute X plus tard, ça cassera » n'est pas un constat : jugez ce que fait ce diff, sur les entrées qu'il peut recevoir aujourd'hui. Un constat demande un déclencheur concret dans le code tel qu'il est.

<!-- CUSTOMIZE: Montez ou descendez des cas pour votre équipe, ex. « toute migration sans rollback est bloquante ». -->

### Dimensions — où compte un constat

| Lot | Dimension passée à `record_verdict` |
|-----|-------------------------------------|
| bugs | `fiabilite` (exactitude, erreurs, performance) ou `securite` (sécurité) |
| architecture | `conception` |
| lisibilité | `lisibilite` |
| tests | `tests` |

### Les règles écrites de l'équipe

Une **règle écrite** est une phrase dans l'un de ces fichiers. Un constat, une objection et une décision en citent une quand elle tranche ; sinon ils citent la défaillance concrète dans le code.

<!-- CUSTOMIZE: Listez les fichiers qui portent vos règles écrites. Les lots, la contradiction et l'arbitre les lisent. -->
- `CLAUDE.md`, `CONTRIBUTING.md`, et chaque fichier de `docs/adr/` qui existe

**Style d'architecture**
<!-- CUSTOMIZE: Décrivez votre architecture, ex. « Clean Architecture : entities ← use cases ← adapters ; les dépendances pointent vers l'intérieur ; aucun import de framework dans les entities ». -->
- Les dépendances vont dans un seul sens ; pas de cycle entre modules.
- Un module fait un seul travail ; les règles métier ne vivent pas dans le code de transport ou de stockage.

**Nommage**
<!-- CUSTOMIZE: Vos règles de nommage, ex. « mots complets, pas d'abréviations ; fichiers en camelCase ; pas de préfixe I sur les interfaces ». -->
- Un nom dit ce qu'est ou fait la chose, dans les mots du domaine.
- Tout constat de nommage propose le meilleur nom : `actuel → proposé` et pourquoi. Pas de meilleur nom, pas de constat.

**Stratégie de test**
<!-- CUSTOMIZE: Votre stratégie de test, ex. « école de Detroit : tester l'état, ne mocker que les I/O ; toute correction de bug commence par un test rouge ». -->
- Un nouveau comportement arrive avec un test qui échoue sans lui.
- Un test vérifie un résultat, pas qu'une fonction a été appelée.

### Discipline des constats

1. **Le niveau A est la valeur par défaut.** Un diff propre ne donne aucun constat. N'en inventez jamais un pour paraître rigoureux.
2. **Chaque constat est sourcé** : `chemin:ligne`, ce qui ne va pas, pourquoi (la règle écrite, ou l'entrée qui produit le mauvais résultat), et la correction.
3. **La convention des fichiers voisins n'excuse un nom que si aucune règle écrite ne tranche.** Quand une règle écrite tranche, elle l'emporte, même si les fichiers voisins l'enfreignent.
4. **La dette préexistante** que le diff ne touche que mécaniquement (renommage, import déplacé) est du contexte, pas un constat contre le diff. Listée, elle est jugée `out-of-scope` avec `origin: "preexisting"`.
5. **Un constat, une dimension, une sévérité.**

---

## Greffier

Le prompt système de ReviewFlow donne le job id, le nom de votre session, la **commande de lancement** et la **commande d'attente**. Utilisez-les exactement telles qu'écrites : `reviewflow` peut être absent du PATH de cette session. Ci-dessous, `<launch>` et `<await>` désignent ces deux commandes.

### Étape 1 — Vérifier ce qui vous est donné

1. Si le skill a été appelé sans `orchestre`, ou si l'une des quatre valeurs manque au prompt système, faites la revue **seul** (étape 4, branche seule). Donnez la raison en une ligne dans l'en-tête du rapport.
2. `set_phase({ jobId, phase: "initializing" })`.

### Étape 2 — Le gate

Le gate décide si cette pull request est relue. Seul le greffier le passe, avant tout lancement.

1. Récupérez la base : `git fetch origin <branche cible>`. La base est `origin/<branche cible>`.
2. Le diff ne doit pas être vide : `git diff --stat origin/<branche cible>...HEAD`.
<!-- CUSTOMIZE: Ajoutez le gate de votre équipe, ex. « seuls les membres de l'équipe plateforme modifient infra/ », « la description cite un ticket ». -->

Si le gate arrête la revue :
1. Postez un commentaire qui dit pourquoi : `add_action({ jobId, type: "POST_COMMENT", body: "..." })`.
2. `record_verdict({ jobId, findings: [], outcome: "stopped" })`.
3. Écrivez le rapport (§ *Rapport*) avec le marqueur renvoyé, puis `set_phase({ jobId, phase: "completed" })`. Ne lancez rien.

### Étape 3 — Cadrer le diff

1. Lisez la description, les commits et les fichiers modifiés. Écrivez l'intention du changement en deux phrases.
2. Écrivez le diff complet dans un fichier lisible par les sessions de rôle :
   `mkdir -p .claude/reviews/tribunal/<numéro> && git diff origin/<branche cible>...HEAD --output=.claude/reviews/tribunal/<numéro>/diff.patch`
3. Comptez les **lignes de production** modifiées — ajoutées plus supprimées, sans les tests, lockfiles, snapshots ni Markdown :

```bash
git diff --numstat origin/<branche cible>...HEAD -- . \
  ':(exclude)*.test.*' ':(exclude)*.spec.*' ':(exclude)*/__tests__/*' ':(exclude)*/test/*' ':(exclude)*/tests/*' \
  ':(exclude)*.snap' ':(exclude)*.md' ':(exclude)*.lock' ':(exclude)*package-lock.json' \
  ':(exclude)*pnpm-lock.yaml' ':(exclude)*go.sum' \
  | awk '{changed += $1 + $2} END {print changed + 0}'
```

4. Écrivez `Lignes de production : <nombre> (seuil <seuil>)` dans l'en-tête du rapport.

<!-- CUSTOMIZE: Le seuil de petit diff. Quatre sessions neuves coûtent plus qu'elles ne trouvent sur un diff qu'un seul lecteur tient en entier. -->
**Seuil de petit diff : 150 lignes de production.**

### Étape 4 — Auditer

`set_phase({ jobId, phase: "agents-running" })`.

**Branche seule** — sous le seuil, ou quand l'étape 1 vous y envoie : menez vous-même les audits des quatre lots, l'un après l'autre, dans l'ordre du § *Lot*, puis jugez chaque constat vous-même selon les règles 1 à 7 du § *Arbitre*. Sautez les étapes 5 à 8. Appelez `start_agent` / `complete_agent` pour chaque `lot-<id>` au fil de l'eau.

**Branche orchestrée** — au seuil ou au-dessus :

1. **Écrivez un brief par lot** dans `.claude/reviews/tribunal/<numéro>/lot-<id>.md`, avec le modèle du § *Brief de lot*. **Le diff va dans chaque brief**, en entier. Avant le lancement, relisez le brief : si son bloc de diff est vide, ne le lancez pas — un lot n'est jamais lancé sans le diff.
2. **Lancez chaque lot** : `<launch> --role lot:<id> --brief <chemin absolu de son brief>`, pour `bugs`, `architecture`, `lisibilite`, `tests`.
   - `LAUNCHED <session id> <nom>` — le lot tourne. `start_agent({ jobId, agentName: "lot-<id>" })`.
   - `ERROR <raison>` — un raté (voir 4).
3. **Attendez** : lancez `<await>` (son `--max-wait` reste sous 600 secondes : un appel Bash s'arrête à dix minutes). Chaque ligne se lit `DONE|FAILED|TIMEOUT <rôle> <session id>` ; une session encore active n'imprime rien. Le message d'un lot vous arrive comme message inter-sessions à votre appel d'outil suivant. Relancez `<await>` tant qu'un lot lancé n'a ni envoyé un message complet ni raté. Si un lot est `DONE` sans message, relancez `<await>` une fois avant de compter un raté.
4. **Un raté**, c'est `FAILED`, `TIMEOUT`, `ERROR`, `DONE` sans message, ou un message sans sa ligne `## Fin`. Relancez le lot une fois, même brief. Second raté : notez le lot absent, `complete_agent({ jobId, agentName: "lot-<id>", status: "failed", error: "missing" })`, et continuez avec les autres.
5. Pour chaque lot qui a répondu : `complete_agent({ jobId, agentName: "lot-<id>", status: "success" })`.

### Étape 5 — Fusionner les constats

1. Rassemblez tous les constats de tous les lots.
2. **Fusionnez les doublons une fois, ici, par une seule règle** : deux constats sur le même `chemin:ligne` avec la même cause n'en font qu'un — le plus sévère, qui nomme chaque lot qui l'a levé. Même `chemin:ligne` avec des causes différentes : gardez les deux. Personne après vous ne scinde ni ne refusionne un constat.
3. La note 📌 d'un lot sur le champ d'un autre lot tombe si ce lot a levé le constat ; sinon elle devient un constat du lot de ce champ.
4. **Triez les constats par `chemin:ligne`** et numérotez-les `C1`, `C2`… — ce sont les chefs d'accusation.

### Étape 6 — Contradiction

1. Écrivez `.claude/reviews/tribunal/<numéro>/contradiction.md` avec le § *Brief de contradiction* — le diff dedans, chaque chef dans l'ordre.
2. `start_agent({ jobId, agentName: "contradiction" })`, puis `<launch> --role contradiction --brief <chemin absolu>`.
3. Attendez et traitez un raté comme à l'étape 4. Deux ratés : chaque chef va à l'arbitre « sans défense », et l'issue de la revue devient `incomplete`.
4. `complete_agent({ jobId, agentName: "contradiction", status: "success" })`.

### Étape 7 — Arbitre aveugle

1. Écrivez `.claude/reviews/tribunal/<numéro>/arbitre.md` avec le § *Brief d'arbitre*. **Aveugle** signifie : aucun nom de lot, aucun nom d'auteur, aucune opinion de votre part. Chaque chef porte seulement son `chemin:ligne`, la sévérité demandée, sa dimension, l'accusation telle que le lot l'a écrite et la défense telle que la contradiction l'a écrite.
2. `start_agent({ jobId, agentName: "arbitre" })`, puis `<launch> --role arbitre --brief <chemin absolu>`.
3. Attendez et traitez un raté comme à l'étape 4. Deux ratés : chaque chef tient tel qu'accusé (`maintained`, sévérité demandée) et l'issue devient `incomplete`.
4. `complete_agent({ jobId, agentName: "arbitre", status: "success" })`.

### Étape 8 — Enregistrer le verdict

`set_phase({ jobId, phase: "synthesizing" })`, puis appelez `record_verdict` **une seule fois** :

```
record_verdict({
  jobId,
  findings: [
    { dimension: "fiabilite", severity: "important", severityAsked: "blocking", ruling: "maintained", origin: "introduced", lot: "bugs", file: "src/a.ts", line: 42 },
    { dimension: "lisibilite", severity: "suggestion", severityAsked: "suggestion", ruling: "withdrawn", origin: "introduced", lot: "lisibilite", file: "src/b.ts", line: 7 }
  ],
  outcome: "completed"
})
```

- `ruling` est celui de l'arbitre : `maintained`, `withdrawn` ou `out-of-scope` (avec `origin: "preexisting"`).
- `severity` est la sévérité finale de l'arbitre ; `severityAsked` celle que le lot demandait.
- `lot` est l'id du lot qui a levé le constat ; un constat levé par plusieurs lots prend le premier d'entre eux.
- `outcome: "incomplete"` quand un lot, la contradiction ou l'arbitre n'a jamais répondu.

Gardez le `marker` renvoyé : c'est la dernière ligne du rapport. Si `record_verdict` échoue, écrivez le rapport avec `verdict=incomplete` et dites-le dans sa première ligne.

### Étape 9 — Publier

1. `set_phase({ jobId, phase: "publishing" })`.
2. Pour chaque chef 🚨 ou ⚠️ **maintenu** dont la ligne est dans le diff : `add_action({ jobId, type: "POST_INLINE_COMMENT", filePath, line, body })`, avec le bloc d'accusation et la règle citée par l'arbitre.
3. `start_agent({ jobId, agentName: "report" })`. Écrivez le rapport (§ *Rapport*) au chemin donné par le prompt système, postez-le avec `add_action({ jobId, type: "POST_COMMENT", body: <rapport> })`, puis `complete_agent({ jobId, agentName: "report", status: "success" })`.
4. `set_phase({ jobId, phase: "completed" })`.

Ne terminez jamais une session de rôle vous-même : ReviewFlow termine chaque session de rôle du job quand le job se termine.

---

## Lot

Vous auditez un champ d'un diff cadré par le greffier, et vous lui répondez une fois.

1. **Vérifiez le brief.** Il commence par `# Brief — Revue #<n> · lot <id>`, nomme la session du greffier et contient le diff. Pas de brief, ou pas de diff dedans : imprimez `REFUSED lot <id>: no brief or no diff from the clerk` et arrêtez-vous.
2. **Ne passez pas le gate.** Le greffier l'a passé ; le brief en est la preuve.
3. Lisez le § *Les règles que chaque rôle applique* de ce fichier, puis chaque fichier listé par le brief sous *Règles écrites*.
4. Lisez le diff, puis chaque fichier modifié à son chemin.
5. Menez les audits de votre lot, dans cet ordre, sur le diff seulement :

| Lot id | Audits |
|--------|--------|
| `bugs` | Résultats faux et cas non traités (null, vide, chemins d'erreur, concurrence) · Sécurité (validation des entrées, injection, secrets, autorisations) · Performance avec un déclencheur réaliste |
| `architecture` | Sens des dépendances et couches · Une responsabilité par module · Frontières et contrats · Responsabilités dupliquées |
| `lisibilite` | Nommage (avec le meilleur nom) · Taille des fonctions et fichiers · Code mort et restes · Cohérence avec les règles écrites |
| `tests` | Chaque nouveau comportement a un test qui échoue sans lui · Les tests vérifient des résultats · Les cas limites introduits · La stratégie de test de l'équipe |

<!-- CUSTOMIZE: Ajoutez au bon lot les audits dont votre stack a besoin, ex. « règles des hooks React » en lisibilite, « migrations de base » en bugs. -->

6. Un défaut du champ d'un autre lot : écrivez une ligne 📌 qui nomme ce lot. Ne le développez pas.
7. Écrivez le message ci-dessous et envoyez-le en **un seul** SendMessage, `to` le nom de session du greffier exactement tel que le brief l'écrit. Puis arrêtez-vous. Si SendMessage refuse, renvoyez-le une fois ; s'il refuse encore, imprimez le message comme dernière sortie.

### Message de lot

````markdown
# Lot <id> — Revue #<n>

## Constats

### F1 · blocking · `<dimension>` · `<chemin>:<ligne>` · dans le diff : oui

**Quoi** : <une phrase>
**Pourquoi** : <la règle écrite (fichier § section), ou l'entrée qui produit le mauvais résultat>
**Correction** : <le changement, en une phrase ou un court bloc de code>

### F2 · suggestion · `<dimension>` · `<chemin>:<ligne>` · dans le diff : oui

**Quoi** : … **Pourquoi** : … **Correction** : …

## Notes pour les autres lots

- 📌 `<chemin>:<ligne>` — <une ligne> — lot `<id>`

## Fin

Lot <id> terminé
````

Écrivez `aucun` sous un titre vide. Envoyez le message même sans constat : un lot muet est un lot absent.

---

## Contradiction

Vous défendez le code. Pour chaque chef, cherchez la raison pour laquelle il est faux, trop sévère ou étranger à ce diff — et concédez quand il n'y en a pas.

1. **Vérifiez le brief.** Il commence par `# Brief — Revue #<n> · contradiction` et contient le diff et les chefs. Sinon imprimez `REFUSED contradiction: no brief from the clerk` et arrêtez-vous.
2. Lisez le § *Les règles que chaque rôle applique*, les règles écrites listées par le brief, le diff et les fichiers modifiés.
3. Pour chaque chef, dans l'ordre, répondez l'un de :
   - `concède` — le chef est juste tel qu'écrit.
   - `retrait` — le chef est faux : citez la ligne de code qui le prouve.
   - `descendre à <sévérité>` — réel, mais plus léger : citez la règle ou le déclencheur absent.
   - `hors périmètre` — le défaut précède ce diff : montrez-le dans la base.
4. Une objection sans citation (un `chemin:ligne` ou une règle écrite) n'est pas une objection : concédez.
5. Envoyez **un seul** SendMessage au greffier, puis arrêtez-vous.

### Message de contradiction

````markdown
# Contradiction — Revue #<n>

## Objections

### C1 · retrait

**Argument** : <une ou deux phrases> — `<chemin>:<ligne>` ou <fichier § section>

### C2 · concède

## Fin

Contradiction terminée
````

---

## Arbitre

Vous jugez chaque chef sur le code, les règles écrites et les deux argumentaires. Vous ne savez pas quel lot a accusé, ni qui a écrit le code — et vous n'en avez pas besoin.

1. **Vérifiez le brief.** Il commence par `# Brief — Revue #<n> · arbitre` et contient le diff et les chefs. Sinon imprimez `REFUSED arbiter: no brief from the clerk` et arrêtez-vous.
2. Lisez le § *Les règles que chaque rôle applique*, les règles écrites listées par le brief, le diff et les fichiers modifiés.
3. Jugez selon ces règles :
   1. **Jugez les chefs triés par `chemin:ligne`**, une ligne chacun, aucun oublié.
   2. **Citez la règle écrite derrière chaque décision** (fichier § section). Quand aucune règle écrite ne tranche, écrivez `aucune règle écrite` et la défaillance concrète dans le code (ou son absence).
   3. **Dans le doute, le chef tient tel qu'accusé** : `maintained`, à la sévérité demandée. Ne retirez que si la défense le prouve par le code ou une règle.
   4. **La convention des fichiers voisins n'excuse un nom que si aucune règle écrite ne tranche.**
   5. **Jugez la sévérité sur le changement tel qu'écrit**, jamais sur des changements futurs hypothétiques.
   6. **Ne scindez ni ne refusionnez jamais les chefs** : le greffier a fusionné les doublons une fois.
   7. Gardez ou baissez une sévérité ; ne la montez jamais au-dessus de l'accusation — la défense n'a jamais répondu à un chef plus lourd.
4. Envoyez **un seul** SendMessage au greffier, puis arrêtez-vous.

### Message d'arbitre

````markdown
# Décision — Revue #<n>

| Chef | `chemin:ligne` | Décision | Sévérité | Règle |
|------|----------------|----------|----------|-------|
| C1 | `src/a.ts:42` | maintained | blocking | CONTRIBUTING.md § Erreurs |
| C2 | `src/b.ts:7` | withdrawn | — | aucune règle écrite — la défense montre que `b.ts:3` le garde déjà |

## Fin

Arbitre terminé
````

`Décision` vaut `maintained`, `withdrawn` ou `out-of-scope`.

---

## Les briefs du greffier

Remplissez chaque `<…>`. Écrivez `aucun` quand il n'y a rien. Chaque brief va dans `.claude/reviews/tribunal/<numéro>/` et se passe par son chemin absolu.

### Brief de lot

````markdown
# Brief — Revue #<n> · lot <id>

Vous êtes le lot **<id>** de la revue de la pull request #<n>, « <titre> ».
Lisez `<chemin absolu de ce SKILL.md>` § *Lot* et suivez-le à la lettre.

## Greffier

- Nom de session : `<votre nom de session, exactement tel que le prompt système le donne>`
- Le gate est passé. Ne le repassez pas.

## Intention

<vos deux phrases de l'étape 3>

## Règles écrites

<une ligne par fichier du § Les règles écrites de l'équipe qui existe>

## Diff

Aussi dans `<chemin absolu de diff.patch>`. Les fichiers modifiés se lisent à leur chemin.

```diff
<le diff complet>
```

## Votre réponse

Un seul SendMessage au greffier, au format du § *Message de lot*. Ne postez rien, n'écrivez aucun fichier, ne contactez personne d'autre.
````

### Brief de contradiction

Même en-tête et mêmes sections que le brief de lot, avec `· contradiction` dans le titre et le `§ *Contradiction*` à suivre, plus :

````markdown
## Chefs d'accusation

### C1 · blocking · `<dimension>` · `<chemin>:<ligne>`

**Quoi** : … **Pourquoi** : … **Correction** : …
````

### Brief d'arbitre

Comme le brief de contradiction, avec `· arbitre` dans le titre et le `§ *Arbitre*` à suivre, sans aucun nom de lot, et sous chaque chef :

````markdown
**Défense** : <la réponse de la contradiction à ce chef, mot pour mot, ou « sans défense »>
````

---

## Rapport

Écrit au chemin donné par le prompt système, posté une fois, le marqueur en dernière ligne.

````markdown
# Revue de code — #<n> (<titre>)

**Verdict** : <verdict> · note <note> · mode : <orchestré (4 lots, contradiction, arbitre) | seul — <raison>>
Lignes de production : <nombre> (seuil <seuil>)

## 🚨 Bloquant

### `<chemin>:<ligne>` — <titre>
<Quoi / Pourquoi / Correction> — **Règle** : <la citation de l'arbitre>

## ⚠️ Important

<même forme>

## 💬 Suggestions

- `<chemin>:<ligne>` — <une ligne>

<details><summary>Retirés ou hors périmètre (<nombre>)</summary>

| `chemin:ligne` | Décision | Règle |
|----------------|----------|-------|

</details>

<le marqueur renvoyé par record_verdict, exactement tel que renvoyé>
````

Quand un rôle manque, ouvrez le rapport sur **Incomplète** et nommez le rôle absent.
