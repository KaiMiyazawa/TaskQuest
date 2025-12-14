# TaskQuest V1 Implementation Notes

## Spec coverage
- **Diff detection (docs/06)**: `detectCompletions` compares `needsAction -> completed` using `(taskId, completedTime)`; snapshot updates only after successful sync; auto sync disabled by default and min 15 min via `chrome.alarms`.
- **Read-only scope**: Manifest uses `https://www.googleapis.com/auth/tasks.readonly`; no complete/update calls are issued.
- **Game rules (docs/01,06)**: XP = base (10) + before-due bonus (5) + daily combo bonus (2 from 3rd completion). Level requirement `50 + level*25`, no cap. Daily stats and streaks use local time `YYYY-MM-DD`.
- **Local persistence**: `chrome.storage.local` holds `gameState`, `lastSnapshot`, `settings`, and a local event log. Initialization keeps defaults intact on install/start.
- **Sync triggers priority**: popup load and manual button call `REQUEST_SYNC` (interactive token), auto sync uses alarms with non-interactive token.
- **Failure handling**: on fetch/auth errors sync returns error without touching snapshot/state; UI stays responsive and shows the error.

## Conservative assumptions
- Tasks without `completedTime` do not receive before-due bonus and don’t retrigger XP when the timestamp later appears; snapshot is updated to the new timestamp without re-awarding.
- “Today’s tasks” in popup prioritize uncompleted tasks due today, then other uncompleted tasks (max 5). This keeps the view compact in the popup footprint.

## V2 swap points (Firebase-ready)
- **Repository boundary**: `GameStateRepository` interface plus `LocalGameStateRepository` implementation. Add `CloudGameStateRepository` in `src/lib/repository/` and wire it in `src/background/index.ts` to replace the local one.
- **Event log**: `appendEvent` stores events locally; the same payload can be forwarded to Firestore/Analytics in V2 without touching game logic.
- **Storage helpers**: centralized in `src/lib/storage.ts`. Swapping persistence (or adding encryption/sync) only needs changes here and the repository wiring.
- **API client**: `src/lib/googleTasksClient.ts` isolates Tasks API + auth. If migrating to a backend proxy or adding write scopes, adjust here.
- **Build & config**: Manifest keeps scopes/permissions small; V2 can expand scope and inject remote endpoints via build-time envs without altering UI code.
