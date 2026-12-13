export interface AuthUrlInput {
  testRuntime: boolean;
  authUrl: string;
  testAuthUrl: string;
}

// Identity runs on its own role (gestiaph_auth). It never falls back to the
// business pool (gestiaph_api): a missing URL is an explicit failure.
export function resolveAuthDatabaseUrl({ testRuntime, authUrl, testAuthUrl }: AuthUrlInput): string {
  if (testRuntime) {
    if (!testAuthUrl) {
      throw new Error("TEST_AUTH_DATABASE_URL is not set: bun test needs the gestiaph_auth pool");
    }
    return testAuthUrl;
  }
  if (!authUrl) {
    throw new Error("AUTH_DATABASE_URL is not set: identity cannot authenticate without the gestiaph_auth pool");
  }
  return authUrl;
}
