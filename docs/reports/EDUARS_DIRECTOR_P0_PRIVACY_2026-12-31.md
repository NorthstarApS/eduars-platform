# Director P0 privacy check 2026-12-31

Branch: `integrate/eduars-20261231-director`  
Checked commit: `c320fe0`

This report covers the browser network check required before further product work. It is not a release approval.

Named source branches had not moved since the inventory: GrokBuild `7cfe267`, Claude `9a4429e`, OIDC `aadad7f`, drag-and-drop `6a5558a`, Numio adapter `b7bc3ba`, realtime load test `20d7a55`. The Numio 3D branch had moved from `9598a9d` to `017973b`, which skips surface cells across unsampled poles. That math work is handled in the next wave.

## Method

An isolated local instance of the integration branch was started on loopback with a dedicated test database and local mail. One synthetic teacher and two synthetic students, `AstaP0` and `BoHemmelig`, used Chromium. Student pages captured join, poll and answer responses from the live server functions and from `/api/live/poll`.

The rooms were quiz, wall, exit ticket, poll and word cloud. The classmate posted a quiz answer, a wall note, an exit ticket, a vote and a cloud word. Teacher classroom mode and presentation mode were opened at 1366 px and 390 px.

## Student network results

Decoded student responses contained only that student's own name.

| Check | Result |
|---|---|
| Student A responses naming only `AstaP0` | 55 |
| Student A responses with an empty student list | 6, from code-only or foreign-id polls |
| Student B responses naming only `BoHemmelig` | 56 |
| Classmate name, answer, exit text, wall note or cloud word in the other student's traffic | none |
| Quiz `correct` field or the next question text in student traffic | none |
| Code-only poll for each room kind | empty students and events |
| Poll with own student id | own name only |
| Poll with a foreign student id | no classmate data |
| Teacher poll with teacher token | both students, quiz solution and next question |
| Student request to teacher workspace | 401 |
| Student request to Teacher Remote | 401 |

A follow-up wall room confirmed the same split: the teacher poll contained the classmate note, and the other student's poll and page did not.

## Classroom and presentation

Classroom mode at 1366 px and 390 px did not show the teacher email, account label or Teacher Remote. Presentation mode at both widths showed only the presentation bar and board surface, with no account details.

## What this does not close

This check covers the live student paths and the classroom/presentation chrome on the integration commit. It does not replace later work on teacher-to-teacher isolation, password reset, SkoleABC webhooks, or unsaved-work recovery. Those remain on the P0 list until they are rechecked on the final commit.

Independent QA has not reviewed this commit.
