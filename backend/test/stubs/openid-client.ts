/**
 * openid-client is ESM-only, which Jest's CommonJS runtime cannot load.
 * e2e tests sign in through dev login, so SSO is never called; this empty stub lets AppModule load.
 */
export {};
