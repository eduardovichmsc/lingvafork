import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CourseAssignmentBlock } from "../src/features/courses/CourseAssignmentBlock";
import type { LessonBlock } from "../src/features/courses/types";

const LOCAL_KEY = "lingvaedu-assignment-submissions-v1";

vi.mock("../src/lib/supabase", () => ({ supabase: null }));
const auth = { user: { id: "student" }, displayName: "Алия", canEditCourses: false };
vi.mock("../src/auth/AuthProvider", () => ({ useAuth: () => auth }));

const block = { id: "block", kind: "assignment", title: "Домашнее задание", content: "Напишите о себе" } as unknown as LessonBlock;
const renderBlock = () => render(<CourseAssignmentBlock block={block} courseId="course" lessonId="lesson" courseLanguage="ru" />);
const savedSubmissions = () => JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}").submissions ?? [];
const answerField = () => screen.findByRole("textbox", { name: "Ответ" });
const sendButton = () => screen.getByRole("button", { name: "Отправить задание" });

beforeEach(() => { localStorage.clear(); });
afterEach(cleanup);

describe("student homework answer", () => {
  it.each(["", "   "])("explains why an empty answer is not sent (%j)", async (value) => {
    renderBlock();
    const field = await answerField();
    fireEvent.change(field, { target: { value } });
    fireEvent.click(sendButton());
    expect(screen.getByRole("alert").textContent).toBe("Напишите ответ или прикрепите файл.");
    expect(document.activeElement).toBe(field);
    expect(savedSubmissions()).toHaveLength(0);

    fireEvent.change(field, { target: { value: "Привет" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not leave the sent text in the input", async () => {
    renderBlock();
    fireEvent.change(await answerField(), { target: { value: "Мой ответ" } });
    fireEvent.click(sendButton());
    const edit = await screen.findByRole("button", { name: "Изменить ответ" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getAllByText("Мой ответ")).toHaveLength(1);
    await waitFor(() => expect(document.activeElement).toBe(edit));
  });

  it("opens the saved answer for editing and replaces it", async () => {
    renderBlock();
    fireEvent.change(await answerField(), { target: { value: "Первый" } });
    fireEvent.click(sendButton());
    fireEvent.click(await screen.findByRole("button", { name: "Изменить ответ" }));
    const field = await answerField() as HTMLTextAreaElement;
    expect(field.value).toBe("Первый");
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "Второй" } });
    fireEvent.click(sendButton());
    await screen.findByText("Второй");
    expect(savedSubmissions()).toMatchObject([{ body: "Второй" }]);
  });

  it("keeps the saved answer when editing is cancelled", async () => {
    renderBlock();
    fireEvent.change(await answerField(), { target: { value: "Первый" } });
    fireEvent.click(sendButton());
    fireEvent.click(await screen.findByRole("button", { name: "Изменить ответ" }));
    fireEvent.change(await answerField(), { target: { value: "Черновик" } });
    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Первый")).toBeTruthy();
    expect(savedSubmissions()).toMatchObject([{ body: "Первый" }]);
  });
});
