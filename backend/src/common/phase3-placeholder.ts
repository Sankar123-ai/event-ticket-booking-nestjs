/**
 * Placeholder repository binding for Phase 2. The Prisma
 * implementations arrive in Phase 3; until then, resolving a
 * repository without a test override fails loudly with this
 * message instead of a cryptic DI error.
 */
export function phase3Placeholder(repositoryName: string): never {
  throw new Error(
    `${repositoryName} has no implementation bound yet: ` +
      'the Prisma implementation arrives in Phase 3. ' +
      'Bind a fake repository in tests via overrideProvider.',
  );
}
