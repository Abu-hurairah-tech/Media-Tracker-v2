import { beforeEach, describe, expect, it } from "vitest";
import {
  detectLegacyLocalStorage,
  normalizeLegacyStatus,
  parseBackupJson,
  parseLegacyDate,
  runMigrationWithEnrichment,
} from "../features/migration/migrationEngine";
import { backend } from "../services/backend";

describe("MediaVault v1 Backup Migration & Non-Destructive Rules", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("parses Phase 1 media-backup.json payload and malformed JSON safely", () => {
    const sample = JSON.stringify({
      backupVersion: "1.0",
      exportedAt: "2026-12-18T15:10:15.202Z",
      origin: "https://abu-hurairah-tech.github.io",
      itemCount: 2,
      mediaVaultTheme: "light",
      mediaVault: [
        {
          id: 1,
          title: "Berserk",
          type: "Anime",
          status: "Watching",
          dateAdded: "18/12/2026",
          statusDate: "18/12/2026",
          imgUrl: "",
        },
        {
          id: 2,
          title: "Interstellar",
          type: "Movie",
          status: "Completed",
          dateAdded: "02/06/2026",
          statusDate: "05/06/2026",
          imgUrl: "https://example.com/poster.jpg",
        },
      ],
    });

    const parsed = parseBackupJson(sample);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.theme).toBe("light");
    expect(() => parseBackupJson("{bad-json")).toThrow(/Invalid JSON/i);
  });

  it("converts DD/MM/YYYY dates and normalizes v1 statuses", () => {
    expect(parseLegacyDate("18/12/2026")).toBe("2026-12-18");
    expect(parseLegacyDate("2026-12-18")).toBe("2026-12-18");
    expect(parseLegacyDate("")).toBeNull();
    expect(normalizeLegacyStatus("Completed")).toBe("Completed");
    expect(normalizeLegacyStatus("Plan to Watch")).toBe("Plan to Watch");
    expect(normalizeLegacyStatus("Watching")).toBe("Watching");
  });

  it("detects and migrates localStorage items with deduplication without ever mutating v1 keys", async () => {
    const originalVault = JSON.stringify([
      {
        id: 101,
        title: "Interstellar",
        type: "Movie",
        status: "Completed",
        dateAdded: "01/06/2026",
        statusDate: "02/06/2026",
        imgUrl: "",
        rating: 4.5,
      },
      {
        id: 102,
        title: "Interstellar",
        type: "Movie",
        status: "Completed",
        dateAdded: "03/06/2026",
        statusDate: "03/06/2026",
        imgUrl: "",
      },
      {
        id: 103,
        title: "Elden Ring",
        type: "Game",
        status: "Watching",
        dateAdded: "10/06/2026",
        statusDate: "10/06/2026",
        imgUrl: "",
      },
    ]);
    localStorage.setItem("mediaVault", originalVault);
    localStorage.setItem("mediaVaultTheme", "dark");

    const detected = detectLegacyLocalStorage();
    expect(detected.items).toHaveLength(3);
    expect(detected.theme).toBe("dark");

    const user = await backend.signUp({
      email: "tester@mediavault.local",
      password: "password123",
      username: "tester_one",
      displayName: "Tester One",
    });

    const summary = await runMigrationWithEnrichment(detected.items, user.id, []);
    expect(summary.importedCount).toBe(2);
    expect(summary.skippedDuplicates).toBe(1);
    expect(summary.enrichedCount).toBe(2);

    const savedLibrary = await backend.getUserLibrary(user.id);
    expect(savedLibrary.some((e) => e.title === "Interstellar" && e.rating === 4.5)).toBe(true);
    expect(savedLibrary.some((e) => e.title === "Elden Ring" && e.status === "Watching")).toBe(true);

    // CRITICAL ASSERTION: old localStorage keys remain 100% untouched!
    expect(localStorage.getItem("mediaVault")).toBe(originalVault);
    expect(localStorage.getItem("mediaVaultTheme")).toBe("dark");
  });
});
