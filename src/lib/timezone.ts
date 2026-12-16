/**
 * Timezone utilities for Jakarta/Bangkok (UTC+7)
 */

const JAKARTA_OFFSET = 7 * 60 * 60 * 1000; // UTC+7 in milliseconds

/**
 * Get current date in Jakarta timezone (UTC+7) as YYYY-MM-DD string
 */
export function getJakartaToday(): string {
  const now = new Date();
  const jakartaTime = new Date(now.getTime() + JAKARTA_OFFSET);
  return jakartaTime.toISOString().split('T')[0];
}

/**
 * Get current date and time in Jakarta timezone as Date object
 */
export function getJakartaNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + JAKARTA_OFFSET);
}

/**
 * Format a date as YYYY-MM-DD in Jakarta timezone
 */
export function formatJakartaDate(date: Date): string {
  const jakartaTime = new Date(date.getTime() + JAKARTA_OFFSET);
  return jakartaTime.toISOString().split('T')[0];
}

/**
 * Format a datetime string (YYYY-MM-DD HH:mm:ss or ISO) as HH:mm in Jakarta timezone
 */
export function formatJakartaTime(datetimeStr: string): string {
  if (!datetimeStr) return '-';
  const date = new Date(datetimeStr);
  const jakartaTime = new Date(date.getTime() + JAKARTA_OFFSET);
  return jakartaTime.toISOString().split('T')[1].substring(0, 5); // HH:mm
}

/**
 * Parse a YYYY-MM-DD string as Jakarta date and return UTC Date
 */
export function parseJakartaDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  // Create date in Jakarta timezone, then convert to UTC
  return new Date(Date.UTC(year, month - 1, day) - JAKARTA_OFFSET);
}