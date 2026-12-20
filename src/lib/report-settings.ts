export interface ReportSettings {
  receipts: boolean;
  property: string; // "" = all, "__none__" = unassigned, else property ID
  location: string; // "" = all, "__none__" = unassigned, else exact location name
  group: "room" | "category";
  audit: boolean;   // audit-checklist mode (tick boxes + checked date, for offline audits)
}

export const REPORT_SETTINGS_COOKIE = "report_settings";

export const DEFAULT_REPORT_SETTINGS: ReportSettings = {
  receipts: false,
  property: "",
  location: "",
  group: "room",
  audit: false,
};

export function parseReportSettings(raw: string | undefined): ReportSettings {
  if (!raw) return DEFAULT_REPORT_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    return {
      receipts: parsed.receipts === true,
      property: typeof parsed.property === "string" ? parsed.property : "",
      location: typeof parsed.location === "string" ? parsed.location : "",
      group: parsed.group === "category" ? "category" : "room",
      audit: parsed.audit === true,
    };
  } catch {
    return DEFAULT_REPORT_SETTINGS;
  }
}
