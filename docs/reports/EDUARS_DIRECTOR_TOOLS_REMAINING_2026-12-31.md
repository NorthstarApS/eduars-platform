# Director remaining tool actions 2026-12-31

Branch: `integrate/eduars-20261231-director`  
This is a developer check, not independent QA.

Head before this check: `6a63d72`.  
Traffic-light persistence landed in `049b4af`. The browser checks below ran against that code.

## Traffic light

The standalone traffic light kept its level only in the open page. It now stores `quiet`, `whisper` or `talk` in classroom state, restores that level after reload, and keeps a local change when two copies of the workspace are merged.

## Seven lesson tools

Timer, stations, groups, seating, board, quiz and name wheel were used as actions, then reloaded, at 768×1024 with touch and keyboard, at 1920×1080 with keyboard, and at 3840×2160 with keyboard.

Board drawing was a canvas stroke on a draw widget. The stroke was still present after reload at all three sizes.

## Teacher isolation

Teacher A saved work on those seven tools. Teacher B did not see A's class, quiz, students, seating, drawing, wheel class or timer class.

## Remaining classroom tools

These were used as real actions on the isolated development server:

- Brain break: spin
- Bookshelf: add a book and reopen
- Checklist: add an item and reopen
- Dice: roll
- Traffic light: set whisper and reopen
- Talk list: next speaker
- Normal pages: write text and reopen
- Lesson flow: create a lesson with a timer step and reopen
- Writing workshop: write and reopen
- Video setup: save a title and reopen
- Typing race: start a run
- Poll: open with a question and two answers, then reopen
- Word cloud: save the prompt and reopen
- Exit ticket: save the prompt and reopen
- Class wall: open the live teacher view
- Week plan: place the saved lesson on Monday and reopen
- Danish, language, history, science, geography and music: save own material and reopen
- Noise meter: start, with an honest microphone denial in this browser
- Numio: pencil stroke on `/numio/` and in the classroom board overlay, both still present after reopen

Dice rolls, the talk-list place and the brain-break spin are live classroom actions. They are not stored as teacher documents.

## Languages

No language is declared finished. Danish marketing stays `index, follow`. German, Swedish and Norwegian marketing stay `noindex, nofollow`.

## Design

Lucide remains temporary. No Envato asset was fetched.

## Still missing

- Native language review
- Original icon set
- Independent QA on the final commit
- No RC, no merge to develop, main or release
