# Spaces — Personal & Team tasks

Next.js 14 · React 18 · TypeScript · Firebase Firestore

## Run
1. `npm install`
2. Copy `.env.local.example` → `.env.local` and paste your Firebase web-app config.
3. In Firebase console → Firestore Database → create a database (test mode is fine for this exercise).
4. `npm run dev` → http://localhost:3000

No seed data is written anywhere. An empty database simply shows the empty state.

## How the requirements are met
- **Spaces never mix:** every task has a `space` field and reads query `where("space","==",space)`.
- **Roles:** `lib/types.ts → can()` is the single permission table, enforced in the UI and again in `lib/api.ts`.
- **Limit:** 5 per space. The Add button opens the Upgrade dialog at the 6th attempt; the API also re-checks the count in Firestore.
- **Fake API:** `lib/api.ts → gate()` adds 1s delay and a 20% random failure *before* any Firestore call, so failures never half-save.
- **Persistence:** tasks live in Firestore; the selected space and role are remembered in localStorage.
