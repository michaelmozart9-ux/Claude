# Spark Academy

Mobile-first web app for learning beginner electrics (Ireland), in English and Italian.
Battery circuits only, no mains work. A learning aid, not an electrical qualification.

## Run

Static files, no build. Serve the folder (opening `index.html` directly from disk will not load the JSON):

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

- `index.html`, `app.js`, `styles.css`: the app
- `spark_content.json`: lessons, questions, badges and labels from the brief (unchanged)
- `strings.json`: extra UI text the brief did not supply, each with `en` and `it`
- `visuals.js`: a picture for every lesson card and question (quiz pictures explain the answer after Check), plus the Ohm's law explorer
- `tests/`: Playwright checks for the brief's "Done when" list and the mini-games

## Test

```bash
MINIGAMES=1 node tests/done_when.test.js
```

## Rules as built

- 6 levels: lesson cards (Level 2 adds a water-pipe analogy; Level 3 adds an interactive Ohm's law explorer, formula triangle and worked example), then 5 questions with shuffled options. Level 1 needs 5/5, others 4/5.
- XP: 10 per correct answer until a level is first passed, 5 on replays, never twice per question per run.
- 3 hearts per run; at zero the lessons show again and the level restarts.
- Stars: 3 for 5/5, 2 for 4/5. Streak animation at 3, 5 and 10.
- Final Mission unlocks after Level 6; an adult ticks it as done.
- Mini-games unlock with their topic: Ohm's challenge (Level 3), Circuit lab (Level 4), Wire match (Level 5).
- Progress, XP, badges and language are saved in localStorage. A run in progress is not saved, so a refresh returns to the map.
