# Director note: timer draft after QA 7b52fdd

Independent QA of `7b52fdd` passed all eight points and did not approve release.

Residual: an unstarted countdown of `07:13` fell back to `05:00` after reload. After Start, the running timer was remembered.

That unstarted duration is the teacher's draft. `+1 min` already saved an idle duration, but typing minutes and seconds did not. The countdown now stores the idle duration and restores both the clock and the minute and second fields after reload.

The fix is `c311ffd`. This note is a developer check, not independent QA. `c311ffd` needs a new independent QA pass. `7b52fdd` is no longer the candidate final commit.

Language review and the original icon set remain open. No language is declared finished. Section 9 is not met.
