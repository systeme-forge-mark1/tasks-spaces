import {
  addDoc, collection, deleteDoc, doc, getCountFromServer, getDocs, query, updateDoc, where,
} from "firebase/firestore";
import { db } from "./firebase";
import { Action, LIMIT, Role, Space, Task, TaskInput, can } from "./types";

export class ApiError extends Error {}
export class LimitError extends Error {}
export class ForbiddenError extends Error {}

const tasksCol = collection(db, "tasks");

/** Fake API behaviour: 1s latency, 20% random failure. Fails BEFORE touching Firestore, so no partial writes. */
async function gate() {
  await new Promise((r) => setTimeout(r, 1000));
  if (Math.random() < 0.2) throw new ApiError("The server didn't respond. Nothing was changed.");
}

function guard(space: Space, role: Role, action: Action) {
  if (!can(space, role, action)) throw new ForbiddenError(`Your role can't ${action} tasks here.`);
}

export async function listTasks(space: Space): Promise<Task[]> {
  await gate();
  // Filtering by space at the query level is what keeps Personal and Team from ever mixing.
  const snap = await getDocs(query(tasksCol, where("space", "==", space)));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Task, "id">) }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function createTask(space: Space, role: Role, input: TaskInput): Promise<Task> {
  await gate();
  guard(space, role, "add");
  const count = (await getCountFromServer(query(tasksCol, where("space", "==", space)))).data().count;
  if (count >= LIMIT) throw new LimitError("Task limit reached");
  const data = { space, ...input, createdAt: Date.now() };
  const ref = await addDoc(tasksCol, data);
  return { id: ref.id, ...data };
}

export async function updateTask(
  space: Space, role: Role, id: string, patch: Partial<TaskInput>, action: "edit" | "complete" = "edit",
): Promise<void> {
  await gate();
  guard(space, role, action);
  await updateDoc(doc(db, "tasks", id), patch);
}

export async function removeTask(space: Space, role: Role, id: string): Promise<void> {
  await gate();
  guard(space, role, "delete");
  await deleteDoc(doc(db, "tasks", id));
}
