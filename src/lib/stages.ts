export const STAGES = { NEW: "New", CONTACTED: "Contacted", TOURING: "Touring", OFFER: "Offer made", CLOSED: "Closed", NOT_NOW: "Not now" } as const;
export type Stage = keyof typeof STAGES;
export const NOTE_KINDS = { NOTE: "Note", CALL: "Call", TEXT: "Text", EMAIL: "Email" } as const;
export const HOT = 35, WARM = 15;
export const heat = (score: number) => (score >= HOT ? "Hot" : score >= WARM ? "Warm" : "Cool");
/** Today's date in New York, yyyy-mm-dd. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
