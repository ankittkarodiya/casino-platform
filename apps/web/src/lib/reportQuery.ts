// Builds "?days=30&adminId=..." for the report endpoints
export function reportQuery(days: number, adminId?: string): string {
  const params = new URLSearchParams({ days: String(days) });
  if (adminId) params.set('adminId', adminId);
  return `?${params.toString()}`;
}
