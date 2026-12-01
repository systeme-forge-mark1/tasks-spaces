export type Space = "personal" | "team";
export type Role = "owner" | "member" | "guest";
export type Status = "todo" | "doing" | "done";
export type Action = "add" | "edit" | "complete" | "delete";

export interface Task {
  id: string;
  space: Space;
  title: string;
  due: string; // YYYY-MM-DD
  status: Status;
  createdAt: number;
}
export type TaskInput = Pick<Task, "title" | "due" | "status">;

export const LIMIT = 5;
export const STATUSES: { value: Status; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "doing", label: "Doing" },
  { value: "done", label: "Done" },
];

/** Personal space has a single user, who is always the owner. */
export function effectiveRole(space: Space, role: Role): Role {
  return space === "personal" ? "owner" : role;
}

export function can(space: Space, role: Role, action: Action): boolean {
  const r = effectiveRole(space, role);
  if (r === "owner") return true;
  if (r === "member") return action !== "delete";
  return false; // guest: view only
}
