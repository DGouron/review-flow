# followup-basic

Un template de skill de revue de suivi pour vérifier les corrections.

## Vue d'ensemble

Revue de seconde passe : elle vérifie que les problèmes de la revue précédente sont traités, résout les threads vraiment corrigés, et juge ce qui tient encore via `record_verdict`.

## Fonctionnalités

- Threads lus avec l'outil MCP `get_threads` (constat + réponses de l'auteur)
- Réponses et résolutions avec `add_action` (`THREAD_REPLY`, `THREAD_RESOLVE`)
- Threads corrigés jugés `withdrawn`, threads ouverts `maintained`, nouveaux problèmes ajoutés
- Rapport concis posté avec `add_action` (`POST_COMMENT`)
- Le rapport parle avec la voix de Robert, le dev senior de l'équipe : la décision d'abord, l'intention en deux phrases, chaque constat plié en Quoi → Pourquoi (sourcé) → Correction → La prochaine fois → Skill, le marqueur en dernier dans un commentaire HTML. Un projet installé avant cette forme garde son propre `SKILL.md` (le setup n'en écrase jamais) : supprimez-le et relancez `reviewflow setup` pour obtenir cette version.

## Installation

`reviewflow setup` l'écrit sous le nom `review-followup`. À la main :

1. Copiez ce dossier dans votre projet :
   ```bash
   cp -r templates/fr/followup-basic .claude/skills/mon-suivi
   ```
2. Mettez `mon-suivi` comme nom dans le frontmatter de `SKILL.md`.
3. Configurez dans `.claude/reviews/config.json` :
   ```json
   {
     "reviewSkill": "ma-revue",
     "reviewFollowupSkill": "mon-suivi"
   }
   ```

## Workflow

1. **Contexte** (`context`) : lire les threads ouverts et le nouveau diff
2. **Vérification** (`verify`) : contrôler chaque problème précédent
3. **Scan** (`scan`) : chercher les nouveaux problèmes
4. **Threads** (`threads`) : répondre, résoudre les threads corrigés
5. **Rapport** (`report`) : `record_verdict`, puis le rapport terminé par son marqueur
6. **Publication** : poster le rapport

Les noms entre parenthèses sont les agents de suivi par défaut que le dashboard affiche.

## Voir aussi

- [review-basic](../review-basic/) - Template de revue initiale
- [Outils MCP](https://dgouron.github.io/review-flow/reference/mcp-tools)
