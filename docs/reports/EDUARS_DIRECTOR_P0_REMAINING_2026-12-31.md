# Director remaining P0 and first tool actions 2026-12-31

Branch: `integrate/eduars-20261231-director`  
This is a developer check, not independent QA.

## Simultaneous 35 browsers

The join race is fixed in `0b85da1`. The original simultaneous script joined 35/35 three times. CI for that commit is green.

## Remaining P0 on the isolated build

Synthetic accounts and local mail only.

| Check | Result |
|---|---|
| Teacher B cannot see teacher A's class, and A cannot see B's | Passed in the browser |
| Reload, second tab, new session, and offline then online keep the class | Passed in the browser |
| Password reset mail arrives locally, old password stops working, new password works, class remains | Passed in the browser |
| Unsigned SkoleABC webhook is rejected | 401 |
| Signed purchase webhook is accepted, redelivery is handled once | Passed against the isolated server |
| Existing unit tests for teacher isolation, reset, webhooks and unsaved work | Passed after the isolated mail cap was cleared of leftover synthetic rows |

## German marketing

`de-de` marketing is `noindex, nofollow` on the integration branch and is no longer in the sitemap. Danish marketing stays `index, follow`. No language is declared finished. Production was not changed.

## First tool actions

Timer, stations, groups, seating, board open/reload, quiz save/reopen and name wheel were used as actions, then reloaded, at 1366 with mouse and at 390 with touch. On 390, group mixing sits behind Settings.

## Still missing

- Tool actions at tablet, 1920×1080 and 4K, plus keyboard, and teacher isolation on those tools
- Board drawing and saving as a real canvas action
- Remaining classroom tools beyond the first seven
- Native language review
- Original icon set; Lucide remains temporary
- Independent QA on the final commit
- No RC, no merge to develop, main or release
