export async function register() {
  const { assertProductionAuthConfig } = await import("@/lib/auth/config");
  assertProductionAuthConfig();
}