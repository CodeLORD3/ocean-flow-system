import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const state = vi.hoisted(() => ({
  uid: "d6283246-763f-436f-b393-1b919a264503" as string | null,
  employees: ["employee-self"],
  calls: [] as { op: string; args: unknown[] }[],
  updated: [{ id: "own" }],
  error: null as null | { message: string },
  rows: [] as { id: string; user_id: string | null; employee_id: string | null; read_at: string | null }[],
  toast: vi.fn(),
}));
vi.mock("@/contexts/StaffAuthContext", () => ({ useStaffAuth: () => ({ user: state.uid ? { id: state.uid } : null }) }));
vi.mock("@/hooks/useOwnPublishedShifts", () => ({ useMyEmployeeIds: () => ({ data: state.employees, isSuccess: true }) }));
vi.mock("sonner", () => ({ toast: { error: state.toast } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => {
    let updating = false;
    let recipientFilter = "";
    const q: Record<string, unknown> = {};
    for (const op of ["select", "eq", "or", "order", "limit", "update", "in"]) {
      q[op] = (...args: unknown[]) => {
        state.calls.push({ op, args });
        if (op === "update") updating = true;
        if (op === "or") recipientFilter = String(args[0]);
        return q;
      };
    }
    q.then = (resolve: (value: unknown) => unknown) => resolve({
      data: updating ? state.updated : state.rows.filter(row =>
        recipientFilter.includes(`user_id.eq.${row.user_id}`) || (state.employees.includes(row.employee_id ?? "") &&
          (recipientFilter.includes("and(user_id.is.null") ? row.user_id === null : recipientFilter.includes("employee_id.in.")))),
      error: updating ? state.error : null,
    });
    return q;
  },
} }));
import { useHrNotifications } from "@/hooks/useHrNotifications";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  state.uid = "d6283246-763f-436f-b393-1b919a264503";
  state.employees = ["employee-self"];
  state.calls = []; state.rows = []; state.updated = [{ id: "own" }]; state.error = null; state.toast.mockClear();
});
describe("HR bell recipient boundaries", () => {
  it("scopes Caisa's reads to her uid or own employee ids, and in_app only", async () => {
    const { result } = renderHook(useHrNotifications, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(state.calls).toContainEqual({ op: "or", args: ["user_id.eq.d6283246-763f-436f-b393-1b919a264503,and(user_id.is.null,employee_id.in.(employee-self))"] });
    expect(state.calls).toContainEqual({ op: "eq", args: ["channel", "in_app"] });
  });
  it("still reads uid-addressed notifications without an employee record", async () => {
    state.employees = [];
    const { result } = renderHook(useHrNotifications, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(state.calls).toContainEqual({ op: "or", args: ["user_id.eq.d6283246-763f-436f-b393-1b919a264503"] });
  });
  it("does not query when signed out", () => {
    state.uid = null;
    renderHook(useHrNotifications, { wrapper });
    expect(state.calls).toEqual([]);
  });
  it("also scopes updates to the recipient and verifies returned ids", async () => {
    const { result } = renderHook(useHrNotifications, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    state.calls = [];
    await act(async () => { await result.current.markRead.mutateAsync(["own"]); });
    expect(state.calls).toContainEqual({ op: "or", args: ["user_id.eq.d6283246-763f-436f-b393-1b919a264503,and(user_id.is.null,employee_id.in.(employee-self))"] });
    expect(state.calls).toContainEqual({ op: "select", args: ["id"] });
    expect(state.toast).not.toHaveBeenCalled();
  });
  it("rejects a silently skipped foreign notification and displays an error", async () => {
    state.updated = [];
    const { result } = renderHook(useHrNotifications, { wrapper });
    await act(async () => {
      await expect(result.current.markRead.mutateAsync(["6cd84c45-5a09-49a8-8449-49fbce99d39f"])).rejects.toThrow();
    });
    expect(state.toast).toHaveBeenCalledOnce();
  });
  it("reports server errors", async () => {
    state.error = { message: "permission denied" };
    const { result } = renderHook(useHrNotifications, { wrapper });
    await act(async () => { await expect(result.current.markRead.mutateAsync(["own"])).rejects.toEqual(state.error); });
    expect(state.toast).toHaveBeenCalledOnce();
  });
  it("shows Erik's HR task to Caisa even though it concerns another employee", async () => {
    state.rows = [{ id: "hr-erik", user_id: "d6283246-763f-436f-b393-1b919a264503", employee_id: "48c34a68-e73a-4d6f-8231-927cd102638b", read_at: null }];
    const { result } = renderHook(useHrNotifications, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.unread.map(row => row.id)).toEqual(["hr-erik"]);
  });
  it("does not show Caisa's HR task in Erik's bell, but preserves his own decisions and legacy notifications", async () => {
    state.uid = "14c186f5-27d6-4a54-86c2-57de858449a5";
    state.employees = ["48c34a68-e73a-4d6f-8231-927cd102638b"];
    state.rows = [
      { id: "hr-erik", user_id: "d6283246-763f-436f-b393-1b919a264503", employee_id: state.employees[0], read_at: null },
      { id: "own-decision", user_id: state.uid, employee_id: state.employees[0], read_at: null },
      { id: "legacy", user_id: null, employee_id: state.employees[0], read_at: null },
    ];
    const { result } = renderHook(useHrNotifications, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.notifications.map(row => row.id)).toEqual(["own-decision", "legacy"]);
  });
});