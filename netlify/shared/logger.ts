/**
 * Lightweight structured logger writing JSON warnings without exposing secrets.
 */

export function logWarning(event: string, detail: string): void {
  const payload = JSON.stringify({ level: 'warn', event, detail });
  process.stderr.write(`${payload}\n`);
}
