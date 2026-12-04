# review-orchestrated

La revue orchestrée — le tribunal. Une session de greffier, quatre lots d'audit dans des sessions neuves, une contradiction qui défend le code, un arbitre aveugle qui tranche, et `record_verdict` qui compte.

## Vue d'ensemble

```
greffier ── gate ── cadrage ──┬─ petit diff ──► revue seule ─────────────────────┐
                              └─ lot:bugs · lot:architecture ·                    │
                                 lot:lisibilite · lot:tests  (diff dans chaque brief)
                                        │ constats                                │
                                        ▼                                         ▼
                          fusion unique, tri par chemin:ligne ─► contradiction ─► arbitre aveugle ─► record_verdict ─► rapport
```

- Chaque lot lit le diff avec un regard neuf, dans sa propre session.
- La contradiction plaide pour le code ; l'arbitre, qui ne sait jamais quel lot a accusé, juge chaque chef et cite la règle écrite qui le fonde.
- Sous le seuil de petit diff (150 lignes de production), le greffier relit seul : quatre sessions coûtent plus qu'elles ne trouvent sur un petit diff.
- Le rapport parle avec la voix de Robert, le dev senior de l'équipe : la décision d'abord, l'intention en deux phrases, chaque constat plié en Quoi → Pourquoi (sourcé) → Correction → La prochaine fois → Skill, le marqueur en dernier dans un commentaire HTML. Un projet installé avant cette forme garde son propre `SKILL.md` (le setup n'en écrase jamais) : supprimez-le et relancez `reviewflow setup` pour obtenir cette version.

## Installation

`reviewflow setup` l'écrit pour vous quand vous choisissez le mode de review **orchestrated**. À la main :

1. Copiez ce dossier dans votre projet :
   ```bash
   cp -r templates/fr/review-orchestrated .claude/skills/review-code
   ```
2. Mettez `review-code` comme nom dans le frontmatter de `SKILL.md`.
3. Remplissez les sections `<!-- CUSTOMIZE: -->` : fichiers de règles écrites, style d'architecture, nommage, stratégie de test, gate, seuil.
4. Activez le mode dans `.claude/reviews/config.json` :
   ```json
   {
     "reviewSkill": "review-code",
     "review": { "mode": "orchestrated" }
   }
   ```

## Coût et durée

| | `single` | `orchestrated` |
|--|----------|----------------|
| Sessions par revue | 1 | 1 greffier + 4 lots + contradiction + arbitre |
| Durée typique | quelques minutes | jusqu'à `review.orchestratedTimeoutMinutes` (45 par défaut) |
| Tokens | 1× | plusieurs fois plus — chaque lot relit le diff |
| Petits diffs | — | relus seuls par le greffier, même coût que `single` |
| Idéal pour | les pull requests du quotidien | les changements risqués ou volumineux, les équipes qui veulent chaque constat plaidé |

## Ce que le template sait déjà

- Un lot n'est jamais lancé sans le diff dans son brief.
- Les doublons sont fusionnés une fois, par une seule règle, avant la contradiction.
- L'arbitre juge dans l'ordre `chemin:ligne`, cite une règle écrite pour chaque décision, et maintient un chef tel qu'accusé en cas de doute.
- La convention de nommage des fichiers voisins n'excuse un nom que si aucune règle écrite ne tranche.
- La sévérité se juge sur le changement tel qu'écrit, jamais sur des changements futurs hypothétiques.

## Voir aussi

- [review-with-agents](../review-with-agents/) — une session, plusieurs audits
- [Guide des revues orchestrées](https://dgouron.github.io/review-flow/guide/review-skills#orchestrated-reviews-the-tribunal)
