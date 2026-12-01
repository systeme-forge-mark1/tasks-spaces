"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { LimitError, createTask, listTasks, removeTask, updateTask } from "@/lib/api";
import { LIMIT, Role, Space, STATUSES, Status, Task, TaskInput, can, effectiveRole } from "@/lib/types";

type Notice = { msg: string; retry?: () => void };
const today = () => new Date().toLocaleDateString("en-CA");
const fmt = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

export default function Page() {
  const [space, setSpace] = useState<Space>("personal");
  const [role, setRole] = useState<Role>("owner");
  const [ready, setReady] = useState(false); // prefs read from localStorage
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const reqId = useRef(0);

  // Remember the last space/role across refreshes (tasks themselves live in Firestore).
  useEffect(() => {
    try {
      const s = localStorage.getItem("space") as Space | null;
      const r = localStorage.getItem("role") as Role | null;
      if (s === "personal" || s === "team") setSpace(s);
      if (r === "owner" || r === "member" || r === "guest") setRole(r);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem("space", space); localStorage.setItem("role", role); } catch {}
  }, [space, role, ready]);

  const load = useCallback(async (s: Space) => {
    const id = ++reqId.current;
    setTasks(null); setLoadError(null); setNotice(null);
    try {
      const data = await listTasks(s);
      if (id === reqId.current) setTasks(data);
    } catch (e) {
      if (id === reqId.current) setLoadError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => { if (ready) load(space); }, [space, ready, load]);

  const er = effectiveRole(space, role);
  const canAdd = can(space, role, "add");
  const full = (tasks?.length ?? 0) >= LIMIT;

  /** Runs a mutation; on failure shows a toast with Retry that re-runs the same action. */
  async function run(fn: () => Promise<void>) {
    setBusy(true); setNotice(null);
    try { await fn(); }
    catch (e) {
      if (e instanceof LimitError) { setEditing(null); setUpgrade(true); }
      else setNotice({ msg: e instanceof Error ? e.message : "Something went wrong.", retry: () => run(fn) });
    } finally { setBusy(false); }
  }

  const save = (input: TaskInput) => run(async () => {
    if (editing === "new") {
      const t = await createTask(space, role, input);
      setTasks((p) => [...(p ?? []), t]);
    } else if (editing) {
      await updateTask(space, role, editing.id, input, "edit");
      setTasks((p) => p?.map((t) => (t.id === editing.id ? { ...t, ...input } : t)) ?? p);
    }
    setEditing(null);
  });

  const setStatus = (t: Task, status: Status) => run(async () => {
    await updateTask(space, role, t.id, { status }, "complete");
    setTasks((p) => p?.map((x) => (x.id === t.id ? { ...x, status } : x)) ?? p);
  });

  const del = (t: Task) => run(async () => {
    await removeTask(space, role, t.id);
    setTasks((p) => p?.filter((x) => x.id !== t.id) ?? p);
  });

  const openAdd = () => (full ? setUpgrade(true) : setEditing("new"));

  return (
    <main data-space={space}>
      <header className="top">
        <div className="brand">Spaces</div>
        <div className="switch" role="tablist" aria-label="Space">
          {(["personal", "team"] as Space[]).map((s) => (
            <button key={s} role="tab" aria-selected={space === s} onClick={() => setSpace(s)}>
              {s === "personal" ? "Personal" : "Team"}
            </button>
          ))}
        </div>
      </header>

      <section className="intro">
        <div>
          <h1>{space === "personal" ? "Your tasks" : "Team tasks"}</h1>
          <p className="sub">
            {space === "personal"
              ? "Only you can see these."
              : "Shared with everyone on the team. What you can do depends on your role."}
          </p>
        </div>

        <div className="meter" aria-label={`${tasks?.length ?? 0} of ${LIMIT} tasks used`}>
          <div className="slots">
            {Array.from({ length: LIMIT }).map((_, i) => (
              <span key={i} className={i < (tasks?.length ?? 0) ? "on" : ""} />
            ))}
          </div>
          <span className="count">{tasks ? `${tasks.length} of ${LIMIT} used` : "Loading…"}</span>
        </div>
      </section>

      <section className="bar">
        {space === "team" && (
          <label className="role">
            <span>Testing as</span>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="owner">Owner — full access</option>
              <option value="member">Member — can’t delete</option>
              <option value="guest">Guest — view only</option>
            </select>
          </label>
        )}
        {canAdd && (
          <button className="primary" onClick={openAdd} disabled={busy || tasks === null}>
            Add task
          </button>
        )}
      </section>

      {busy && <div className="progress" role="status" aria-label="Saving" />}

      {tasks === null && !loadError && (
        <ul className="list" aria-busy="true" aria-label="Loading tasks">
          {[0, 1, 2].map((i) => <li key={i} className="card skeleton" />)}
        </ul>
      )}

      {loadError && (
        <div className="panel error" role="alert">
          <h2>Couldn’t load your tasks</h2>
          <p>{loadError}</p>
          <button className="primary" onClick={() => load(space)}>Retry</button>
        </div>
      )}

      {tasks && tasks.length === 0 && (
        <div className="panel">
          <h2>{space === "personal" ? "Nothing on your list" : "No team tasks yet"}</h2>
          <p>
            {canAdd
              ? "Add your first task to get started."
              : "Guests can view tasks but not add them. Switch role to add some."}
          </p>
          {canAdd && <button className="primary" onClick={openAdd}>Add a task</button>}
        </div>
      )}

      {tasks && tasks.length > 0 && (
        <ul className="list">
          {tasks.map((t) => {
            const overdue = t.status !== "done" && t.due && t.due < today();
            return (
              <li key={t.id} className={`card s-${t.status}`}>
                <button
                  className="check"
                  aria-label={t.status === "done" ? "Mark as to do" : "Mark as done"}
                  aria-pressed={t.status === "done"}
                  disabled={busy || !can(space, role, "complete")}
                  onClick={() => setStatus(t, t.status === "done" ? "todo" : "done")}
                />
                <div className="main">
                  <div className="title">{t.title}</div>
                  <div className={`due ${overdue ? "late" : ""}`}>
                    {t.due ? `${overdue ? "Overdue · " : "Due "}${fmt(t.due)}` : "No due date"}
                  </div>
                </div>
                <select
                  className={`pill p-${t.status}`}
                  aria-label={`Status of ${t.title}`}
                  value={t.status}
                  disabled={busy || !can(space, role, "complete")}
                  onChange={(e) => setStatus(t, e.target.value as Status)}
                >
                  {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <div className="actions">
                  {can(space, role, "edit") && (
                    <button className="ghost" disabled={busy} onClick={() => setEditing(t)}>Edit</button>
                  )}
                  {can(space, role, "delete") && (
                    <button className="ghost danger" disabled={busy} onClick={() => del(t)}>Delete</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {er === "guest" && tasks && tasks.length > 0 && (
        <p className="hint">You’re a Guest, so this space is read-only.</p>
      )}

      {editing && (
        <TaskDialog
          initial={editing === "new" ? null : editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}

      {upgrade && (
        <div className="overlay" onClick={() => setUpgrade(false)}>
          <div className="dialog upgrade" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2>You’ve used all {LIMIT} tasks in this space</h2>
            <p>
              Free spaces hold up to {LIMIT} tasks. Upgrade to add more, or finish and delete a task to
              make room.
            </p>
            <div className="row">
              <button className="ghost" onClick={() => setUpgrade(false)}>Not now</button>
              <button className="primary" onClick={() => setUpgrade(false)}>Upgrade plan</button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="toast" role="alert">
          <span>{notice.msg}</span>
          {notice.retry && <button onClick={notice.retry}>Retry</button>}
          <button className="x" aria-label="Dismiss" onClick={() => setNotice(null)}>×</button>
        </div>
      )}
    </main>
  );
}

function TaskDialog({
  initial, busy, onClose, onSave,
}: { initial: Task | null; busy: boolean; onClose: () => void; onSave: (i: TaskInput) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [due, setDue] = useState(initial?.due ?? "");
  const [status, setStatus] = useState<Status>(initial?.status ?? "todo");
  const [touched, setTouched] = useState(false);
  const invalid = title.trim().length === 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!invalid) onSave({ title: title.trim(), due, status });
  }

  return (
    <div className="overlay" onClick={onClose}>
      <form className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{initial ? "Edit task" : "Add task"}</h2>
        <label>
          Title
          <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" />
          {touched && invalid && <small className="err">Give the task a title.</small>}
        </label>
        <div className="two">
          <label>
            Due date
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <div className="row">
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add task"}</button>
        </div>
      </form>
    </div>
  );
}
