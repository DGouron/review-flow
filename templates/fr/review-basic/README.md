# review-basic

Un template minimal de skill de revue pour Reviewflow : une passe d'analyse, des constats jugés via `record_verdict`.

## Vue d'ensemble

- Analyse en une passe, suivie comme l'agent `analysis`, puis le `report`
- Trois sévérités (bloquant / important / suggestion), chaque constat dans une dimension
- Le verdict et la note viennent de l'outil MCP `record_verdict` ; le rapport se termine par le marqueur qu'il renvoie
- Rapport et commentaires inline postés avec l'outil MCP `add_action`
- Le rapport parle avec la voix de Robert, le dev senior de l'équipe : la décision d'abord, l'intention en deux phrases, chaque constat plié en Quoi → Pourquoi (sourcé) → Correction → La prochaine fois → Skill, le marqueur en dernier dans un commentaire HTML. Un projet installé avant cette forme garde son propre `SKILL.md` (le setup n'en écrase jamais) : supprimez-le et relancez `reviewflow setup` pour obtenir cette version.

## Installation

`reviewflow setup` l'écrit pour vous quand vous choisissez le preset **Basic**. À la main :

1. Copiez ce dossier dans votre projet :
   ```bash
   cp -r templates/fr/review-basic .claude/skills/ma-revue
   ```
2. Mettez `ma-revue` comme nom dans le frontmatter de `SKILL.md`.
3. Adaptez les sections `<!-- CUSTOMIZE: -->` : persona du reviewer, checklist, catégories d'analyse.
4. Pointez le projet dessus dans `.claude/reviews/config.json` :
   ```json
   {
     "github": true,
     "gitlab": false,
     "defaultModel": "sonnet",
     "reviewSkill": "ma-revue",
     "reviewFollowupSkill": "review-followup",
     "agents": [
       { "name": "analysis", "displayName": "Analyse" },
       { "name": "report", "displayName": "Rapport" }
     ]
   }
   ```

Gardez `agents` tel quel : ReviewFlow en tire le périmètre d'audit de la revue. Sans lui, le prompt système demande sa liste d'audits par défaut au lieu d'une passe unique.

## Voir aussi

- [review-with-agents](../review-with-agents/) - Un audit par agent configuré
- [Guide des skills de revue](https://dgouron.github.io/review-flow/guide/review-skills) - Comment un verdict est calculé
- [Outils MCP](https://dgouron.github.io/review-flow/reference/mcp-tools) - `set_phase`, `start_agent`, `add_action`, `record_verdict`
