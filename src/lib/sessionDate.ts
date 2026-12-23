export type ComputedSessionStatus = "SCHEDULED" | "LIVE" | "ENDED";

interface SessionStatusInput {
    startTime: string | Date;
    duration: number;
    status?: string;
}

function buildLocalDate(
    year: number,
    month: number,
    day: number,
    hour = 0,
    minute = 0,
    second = 0
): Date {
    if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31 ||
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59 ||
        second < 0 ||
        second > 59
    ) {
        return new Date(NaN);
    }

    const parsed = new Date(year, month - 1, day, hour, minute, second, 0);

    // Reject calendar rollovers (e.g. 31/02/2026 -> 03/03/2026)
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day ||
        parsed.getHours() !== hour ||
        parsed.getMinutes() !== minute ||
        parsed.getSeconds() !== second
    ) {
        return new Date(NaN);
    }

    return parsed;
}

/**
 * Parses a session date/time string without swapping day and month.
 * - `DD/MM/YYYY` or `DD-MM-YYYY` (optional time `HH:mm[:ss]`) -> local time
 * - `YYYY-MM-DD[T ]HH:mm[:ss]` without timezone -> local time
 * - ISO-8601 strings with timezone (`Z` or `±HH:mm`) -> exact instant
 */
export function parseSessionDateTime(value: string): Date {
    if (typeof value !== "string") return new Date(NaN);
    const trimmed = value.trim();
    if (!trimmed) return new Date(NaN);

    // Match DD/MM/YYYY or DD-MM-YYYY with optional time
    const dmyMatch = trimmed.match(
        /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
    );
    if (dmyMatch) {
        const [, day, month, year, hour = "0", minute = "0", second = "0"] = dmyMatch;
        return buildLocalDate(
            Number(year),
            Number(month),
            Number(day),
            Number(hour),
            Number(minute),
            Number(second)
        );
    }

    // Match naive YYYY-MM-DD[T ]HH:mm[:ss] (e.g. HTML datetime-local input) in local time
    const isoLocalMatch = trimmed.match(
        /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?$/
    );
    if (isoLocalMatch) {
        const [, year, month, day, hour = "0", minute = "0", second = "0"] = isoLocalMatch;
        return buildLocalDate(
            Number(year),
            Number(month),
            Number(day),
            Number(hour),
            Number(minute),
            Number(second)
        );
    }

    // Parse full ISO strings that include an explicit timezone offset (Z or ±HH:mm)
    if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
        return new Date(trimmed);
    }

    return new Date(NaN);
}

/**
 * Formats a date consistently as DD/MM/YYYY regardless of browser locale.
 */
export function formatSessionDate(dateInput: string | Date): string {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(date.getTime())) return "Invalid Date";

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

/**
 * Computes session status from startTime, duration (in minutes), and stored status.
 */
export function getSessionStatus(
    session: SessionStatusInput,
    nowMs: number = Date.now()
): ComputedSessionStatus {
    if (session.status === "ENDED") return "ENDED";

    const start = session.startTime instanceof Date
        ? session.startTime
        : new Date(session.startTime);
    const startMs = start.getTime();
    if (Number.isNaN(startMs)) return "SCHEDULED";

    const durationMs = Number(session.duration || 0) * 60000;
    const endMs = startMs + durationMs;

    if (nowMs >= endMs) {
        return "ENDED";
    }
    if (nowMs >= startMs || session.status === "LIVE") {
        return "LIVE";
    }
    return "SCHEDULED";
}
