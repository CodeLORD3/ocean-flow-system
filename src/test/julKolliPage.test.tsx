import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import JulKolli from "@/pages/JulKolli";

describe("Sidan Kollietiketter svenska varor", () => {
  it("räknar ikryssade rader, lägger till och tar bort", () => {
    render(<JulKolli />);
    expect(screen.getByRole("button", { name: "Skriv ut (43 etiketter)" })).toBeTruthy();
    expect((screen.getByLabelText("Mottagare") as HTMLInputElement).value).toBe("Fiskskaldjur Zollikon");
    expect((screen.getByLabelText("Orderrad") as HTMLInputElement).value).toBe("Order vecka 51 · leverans 16.12.2026");
    fireEvent.click(screen.getByLabelText("Ta med rad 1"));
    expect(screen.getByRole("button", { name: "Skriv ut (42 etiketter)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lägg till rad" }));
    expect(screen.getByRole("button", { name: "Skriv ut (43 etiketter)" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Ta bort" })[43]);
    expect(screen.getByRole("button", { name: "Skriv ut (42 etiketter)" })).toBeTruthy();
    expect(screen.getByText("Skrivare: Brother QL-800. Pappersstorlek om 62mm, marginaler Inga, skala 100.")).toBeTruthy();
  });
});
