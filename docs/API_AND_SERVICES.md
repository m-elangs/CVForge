# CVForge API, Service Layer & Implementation Notes

UI components never execute raw Supabase queries directly. All data access flows through typed service modules in `src/services/` and TanStack Query hooks in `src/hooks/queries.ts`.

## Services

- **`src/services/auth.ts`**: `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `updatePassword`, `updateEmail`, `updateFullName`, `reauthenticate`, `deleteAccount`, `exportMyData`.
- **`src/services/profile.ts`**: `getProfile`, `updateProfile`, `listItems`, `listAllItems`, `createItem`, `updateItem`, `deleteItem`, `reorderItems`, `listTemplates`, `getSettings`, `updateSettings`.
- **`src/services/resumes.ts`**: `listResumes` (with escaped `ilike` search, status filter, sort, pagination), `getResumeStats`, `getResume`, `createResume`, `saveResume` (RPC), `duplicateResume` (RPC), `renameResume`, `setResumeStatus`, `setDefaultResume` (RPC), `deleteResume`, `listVersions`, `restoreVersion` (RPC).
- **`src/services/ats.ts`**: `saveReport`, `listReports`, `deleteReport`.
- **`src/lib/errors.ts`**: `toAppError()` translates PostgreSQL SQLSTATE codes (`40001`, `P0002`, `54000`, `23514`, `42501`) and Supabase Auth messages into safe user-facing messages.

## Autosave Architecture (`src/features/resumes/autosave.ts`)

`AutosaveController` guarantees:
1. **Debouncing**: Batches rapid keystrokes (default 1.2s).
2. **Serialization**: At most one RPC in flight; newer edits wait for the active save to finish and immediately follow with the latest state.
3. **Optimistic Concurrency**: Every write sends `expectedRevision`; stale tabs receive `40001` (`conflict`) and prompt the user to reload rather than silently overwriting newer edits.
4. **Offline Draft Recovery**: Pending edits are persisted to `localStorage` (`cvforge:draft:<resumeId>`) and cleared once confirmed by the server.
5. **Throttled Snapshots**: Automatic version snapshots are created at most once per interval (5 min) or on explicit "Save Checkpoint", never per keystroke.
