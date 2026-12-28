import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../src/App";

const mock = vi.hoisted(() => ({
  auth: { displayName: "Анна", initials: "А", avatarUrl: "", isAdmin: false, canEditCourses: false,
    session: { access_token: "test-token" }, user: { id: "viewer" }, signOut: vi.fn() },
  store: { courses: [], loading: false, loadError: "", reload: vi.fn(), enrolledCourseIds: [], progress: [],
    progressLoading: false, progressError: "", retryProgress: vi.fn() },
}));
vi.mock("../src/lib/supabase", () => {
  const query: object = new Proxy({}, { get: (_target, key) => key === "then"
    ? (resolve: (value: unknown) => void) => Promise.resolve({ data: [], error: null }).then(resolve)
    : () => query });
  return { isSupabaseConfigured: true, supabase: { from: () => query, channel: () => query, removeChannel: vi.fn() } };
});
vi.mock("../src/auth/AuthProvider", () => ({ useAuth: () => mock.auth }));
vi.mock("../src/features/courses/CourseProvider", () => ({ useCourses: () => mock.store }));
vi.mock("../src/features/courses/CoursePlayerPage", () => ({ CoursePlayerPage: () => <main>Материал</main> }));
vi.mock("../src/features/overview/StudentGuide", () => ({ StudentGuide: () => null }));

const mount = (path = "/calendar") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const sidebar = () => within(document.querySelector<HTMLElement>(".sidebar")!);

beforeEach(() => {
  mock.auth.isAdmin = false;
  mock.auth.canEditCourses = false;
  localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("workspace shell by role", () => {
  it("does not offer students sections they cannot open", () => {
    mount();
    expect(sidebar().getByText("Ученик")).toBeTruthy();
    expect(sidebar().queryByRole("button", { name: "Группы" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Глобальный поиск"), { target: { value: "группы" } });
    expect(screen.queryByText("Учебные группы")).toBeNull();
  });
  it("shows teachers their groups and their real role", () => {
    mock.auth.canEditCourses = true;
    mount();
    expect(sidebar().getByText("Сотрудник")).toBeTruthy();
    expect(sidebar().getByRole("button", { name: "Группы" })).toBeTruthy();
  });
  it("names the lesson page in the browser title", () => {
    mount("/courses/learn");
    expect(document.title).toBe("Урок — LingvaEdu");
  });
});
