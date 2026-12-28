import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SelectionTranslator } from "../src/components/SelectionTranslator";

vi.mock("../src/auth/AuthProvider", () => ({ useAuth: () => ({ session: { access_token: "token" } }) }));

const rect = { top: 10, right: 90, bottom: 30, left: 10, width: 80, height: 20 };

beforeEach(() => {
  Range.prototype.getClientRects = () => [rect] as unknown as DOMRectList;
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ translation: "доброе утро" }) })));
});
afterEach(() => { cleanup(); window.getSelection()?.removeAllRanges(); vi.unstubAllGlobals(); });

const selectPhrase = async () => {
  const phrase = screen.getByText("good morning");
  window.getSelection()!.selectAllChildren(phrase);
  fireEvent.mouseUp(phrase);
  await screen.findByText("доброе утро");
};

it("does not offer the vocabulary while the feature is not available", async () => {
  render(<div className="coursePlayer"><p>good morning</p><SelectionTranslator /></div>);
  await selectPhrase();
  expect(screen.queryByRole("button", { name: /словарь/ })).toBeNull();
});

it("offers the vocabulary when a handler is provided", async () => {
  const add = vi.fn();
  render(<div className="coursePlayer"><p>good morning</p><SelectionTranslator onAddToVocabulary={add} /></div>);
  await selectPhrase();
  fireEvent.click(screen.getByRole("button", { name: /словарь/ }));
  await screen.findByText("Добавлено в словарь");
  expect(add).toHaveBeenCalledWith({ source: "good morning", translation: "доброе утро" });
});
