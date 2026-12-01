# Testing guide

Manual test plan for the Spaces task app (Next.js + TypeScript + Firebase Firestore).
Each test lists the steps and the expected result. Tick the box when it passes.

## Before you start

1. Firebase is configured and `.env.local` is filled in (see the Firebase setup guide).
2. The app is running with `npm run dev`, or open your deployed URL.
3. Open the browser DevTools console, so Firebase errors are visible.
4. Start with an empty `tasks` collection in Firestore. The app never writes seed data.

### Things to know

- **Fake API:** every request waits 1 second and fails 20% of the time on purpose. A failure is not a bug. Press **Retry**.
- **Nothing is saved on a failed request.** The failure happens before Firestore is called.
- **Limit:** 5 tasks per space. Personal and Team are counted separately.
- **Roles** apply only in Team. Personal is always full access, and the role selector is hidden there.

---

## 1. Spaces never mix

- [ ] In **Personal**, add a task titled `Personal A`.
- [ ] Switch to **Team**. `Personal A` is **not** shown. The empty state "No team tasks yet" appears.
- [ ] In Team, add a task titled `Team A`.
- [ ] Switch back to **Personal**. Only `Personal A` is shown.
- [ ] In Firestore **Data → tasks**, each document has `space` set to `personal` or `team`.
- [ ] The accent colour changes between blue (Personal) and green (Team).

## 2. Task actions

Use Personal, or Team as Owner.

| Test | Steps | Expected |
|---|---|---|
| Add | Click **Add task**, enter a title, a due date and a status, then **Add task** | Task appears in the list. The meter fills one slot. |
| Title required | Open the add dialog and submit with an empty title | "Give the task a title." is shown and nothing is saved |
| Edit | Click **Edit**, change the title, date and status, then **Save changes** | The card updates |
| Complete | Click the circle checkbox | Status becomes Done and the title is struck through |
| Undo complete | Click the checkbox on a Done task | Status returns to To do |
| Change status | Use the status dropdown on a card | Status updates. The card edge colour changes. |
| Delete | Click **Delete** | The task is removed and the meter drops one slot |
| Overdue | Add a task with a past due date and status To do or Doing | The due text turns red and says "Overdue" |
| Overdue clears | Mark that task Done | The overdue styling goes away |

## 3. Roles (Team only)

Switch to **Team**. Add at least one task as **Owner** first so there is something to view.

| Role | Add | Edit | Complete / status | Delete |
|---|---|---|---|---|
| Owner | Yes | Yes | Yes | Yes |
| Member | Yes | Yes | Yes | **No** (button hidden) |
| Guest | **No** (button hidden) | **No** | **No** (checkbox and dropdown disabled) | **No** |

- [ ] **Owner:** every control is visible and works.
- [ ] **Member:** there is no Delete button on any card.
- [ ] **Guest:** no Add button, no Edit, no Delete. A "read-only" hint appears under the list.
- [ ] **Guest with an empty Team:** the empty state says guests can't add tasks.
- [ ] **Personal:** the role selector is not visible, and all actions work.
- [ ] Reload the page. The selected space and role are remembered.

## 4. Task limit (5 per space)

- [ ] In one space, add 5 tasks. The meter shows 5 of 5 used.
- [ ] Click **Add task** again. The **Upgrade** dialog appears: "You've used all 5 tasks in this space".
- [ ] Click **Not now**. The dialog closes and no 6th task is created.
- [ ] Delete one task, then add again. It works.
- [ ] The other space is not affected. If Personal is full, Team still accepts tasks.
- [ ] Server check: in Firestore **Data**, confirm the space never has more than 5 documents.

## 5. Fake API: loading, error, empty

**Loading**
- [ ] Reload the page, or switch spaces. Three skeleton cards show for about 1 second.
- [ ] While adding, editing, completing or deleting, a thin progress bar shows and the buttons are disabled.

**Error with retry (load)**
- [ ] Reload or switch spaces repeatedly until you see "Couldn't load your tasks".
- [ ] Click **Retry**. The list loads (it may take more than one try).

**Error with retry (actions)**
- [ ] Repeat any add, edit, complete or delete until a toast appears with **Retry**.
- [ ] Confirm nothing changed in the list or in Firestore.
- [ ] Click **Retry**. The same action runs again and succeeds.

**Force a failure every time**
In `lib/api.ts`, temporarily change `Math.random() < 0.2` to `Math.random() < 1`. Every request now fails. Restore `0.2` afterwards.

**Empty state**
- [ ] With no tasks in a space, "Nothing on your list" (Personal) or "No team tasks yet" (Team) appears with an add button.
- [ ] Delete all tasks in a space. The empty state returns.

## 6. Persistence

- [ ] Add tasks in both spaces and refresh the browser. Tasks are still there after the 1-second load.
- [ ] Open the app in a private window or a different browser. The same tasks appear (data is in Firestore).
- [ ] Change a status, edit a title, and delete a task. Refresh. The changes persisted.
- [ ] Check Firestore **Data**. It matches what the app shows.
- [ ] The app never creates tasks by itself. A fresh empty database stays empty.

## 7. Firestore connection

- [ ] No `Missing or insufficient permissions` error in the console. If it appears, republish the Firestore rules.
- [ ] No errors about `projectId` or `apiKey`. If it appears, check `.env.local` and restart the dev server.

## 8. Responsive design

Use DevTools device mode, or a real phone.

- [ ] **Desktop (1280px):** the content is centred in a column about 760px wide, with the meter next to the heading.
- [ ] **Tablet (768px):** the layout is the same as desktop with no horizontal scroll.
- [ ] **Mobile (375px):**
  - [ ] The header, space switch and role selector fit on screen.
  - [ ] Task cards restack, with Edit and Delete on their own row.
  - [ ] **Add task** is full width.
  - [ ] Dialogs slide up from the bottom.
  - [ ] No horizontal scrolling.
- [ ] Tap targets are comfortable (at least 40px).
- [ ] The error toast sits above the bottom edge and doesn't overlap the dialog.

## 9. Accessibility checks

- [ ] Tab through the page. A visible focus outline appears on every control.
- [ ] The add and edit dialogs close when clicking outside them.
- [ ] The title field is focused when the dialog opens.
- [ ] With "reduce motion" turned on in your OS, the animations stop.

## 10. Quick regression checklist (before submitting)

- [ ] Personal and Team tasks stay separate.
- [ ] Owner, Member and Guest behave as in the table above.
- [ ] The 6th task shows the Upgrade message in both spaces.
- [ ] Loading, error and retry, and the empty state all appear.
- [ ] Tasks survive a refresh.
- [ ] `lib/api.ts` still has `Math.random() < 0.2`.
- [ ] `npm run build` completes without errors.

## Known limitations

- There are no user accounts. Roles are chosen from a dropdown, so they are not secure.
- Everyone who opens the app sees the same Personal and Team data.
- The role and limit checks run in the app, not in Firestore security rules.
- To enforce these on the server, add Firebase Authentication and role-based rules.