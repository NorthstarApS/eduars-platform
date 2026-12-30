# Director simultaneous 35-browser live check 2026-12-31

Branch: `integrate/eduars-20261231-director`  
This is a developer check, not independent QA.

## Cause

The earlier simultaneous join failed because the student nickname field lost what had been typed. The server HTML is Danish. The first client render used the browser language, so React reported a hydration mismatch. The nickname field was a controlled empty input, and hydration cleared the typed name. Join then stopped with the empty-name message. Sequential joins were slower, so the page had usually hydrated before typing. Simultaneous joins hit the race.

A diagnostic that filled the nickname and then waited reproduced the wipe: the field was empty and the page asked for a nickname. Rate limits and a 35-student cap were not the cause.

## Fix

`StudentJoin` now starts in Danish, reads language and query values after mount, keeps the nickname field uncontrolled, and joins with the value that is actually in the field.

## Retest

The original simultaneous script opened 35 Chromium pages at once, filled each nickname after `domcontentloaded`, and clicked Join.

| Run | Joined in the student UI | Seen by the teacher |
|---|---|---|
| 1 | 35/35 | 35 |
| 2 | 35/35 | 35 |
| 3 | 35/35 | 35 |

The fill-then-wait diagnostic kept the typed nickname and joined. Sequential 35/35 from the earlier check is unchanged. This is still not independent QA.
