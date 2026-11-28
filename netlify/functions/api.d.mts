export function resetInternalStateForTests(): void;
export function validateSafeInput(text: string, maxLength?: number): string;
export function calculateIndianNaqi(
  pm25: number,
  pm10?: number,
  no2?: number,
  o3?: number,
  coUg?: number,
): { naqi: number; category: string; dominant: string };
export function calculateDirectImpact(payload: {
  selected_action_ids: string[];
  baseline_pm2_5: number;
  commute_days_per_week?: number;
  household_size?: number;
}): {
  baseline_indoor_pm25: number;
  indoor_pm25_reduction_pct: number;
  co2_avoided_kg_week: number;
  monthly_savings_inr: number;
};
export function handler(event: {
  httpMethod: string;
  path: string;
  headers?: Record<string, string>;
  queryStringParameters?: Record<string, string>;
  body?: string;
}): Promise<{
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}>;
