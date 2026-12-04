# review-with-agents

Un skill de revue qui mène un audit séquentiel par agent configuré pour le projet.

## Vue d'ensemble

- Les audits sont les `agents` de `.claude/reviews/config.json` (sans `threads` ni `report`) ; ReviewFlow les transmet à la revue comme son **REVIEW AUDIT SCOPE**
- Chaque audit est suivi avec `start_agent` / `complete_agent` sous son `name` exact
- Les audits tournent l'un après l'autre, jamais en parallèle, pour éviter les pics mémoire
- Le verdict et la note viennent de l'outil MCP `record_verdict`
- Le rapport parle avec la voix de Robert, le dev senior de l'équipe : la décision d'abord, l'intention en deux phrases, chaque constat plié en Quoi → Pourquoi (sourcé) → Correction → La prochaine fois → Skill, le marqueur en dernier dans un commentaire HTML. Un projet installé avant cette forme garde son propre `SKILL.md` (le setup n'en écrase jamais) : supprimez-le et relancez `reviewflow setup` pour obtenir cette version.

## Installation

`reviewflow setup` l'écrit pour vous avec le preset **Backend**, **Frontend**, **Fullstack** ou **Custom**, avec les `agents` correspondants. À la main :

1. Copiez ce dossier dans votre projet :
   ```bash
   cp -r templates/fr/review-with-agents .claude/skills/ma-revue
   ```
2. Mettez `ma-revue` comme nom dans le frontmatter de `SKILL.md`.
3. Adaptez le tableau des audits dans la section `<!-- CUSTOMIZE: -->`.
4. Configurez les audits dans `.claude/reviews/config.json` :
   ```json
   {
     "reviewSkill": "ma-revue",
     "agents": [
       { "name": "clean-architecture", "displayName": "Clean Archi" },
       { "name": "testing", "displayName": "Testing" },
       { "name": "code-quality", "displayName": "Code Quality" },
       { "name": "report", "displayName": "Rapport" }
     ]
   }
   ```

## Ajouter un audit

1. Ajoutez `{ "name": "<name>", "displayName": "<libellé>" }` à `agents`.
2. Ajoutez une ligne pour `<name>` au tableau des audits de `SKILL.md` : quoi vérifier et sa `dimension`.

## Voir aussi

- [review-basic](../review-basic/) - Template plus simple, une seule passe
- [review-orchestrated](../review-orchestrated/) - Le tribunal : lots, contradiction, arbitre
- [Guide des skills de revue](https://dgouron.github.io/review-flow/guide/review-skills)
