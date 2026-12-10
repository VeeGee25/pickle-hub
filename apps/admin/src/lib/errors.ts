type DbError = { code?: string; message: string } | null | undefined;

/**
 * Message to show for a failed admin RPC. Business-rule errors (P0001) are
 * written for people, so they are shown as is; anything else is unexpected.
 */
export function actionErrorMessage(error: DbError): string {
  if (!error) return 'Something went wrong. Try again.';
  if (error.code === 'P0001') return error.message;
  if (error.code === '42501') return 'Your account is not allowed to do this.';
  return `Unexpected error: ${error.message}`;
}

/** Throws for a failed read so the page's error boundary shows it. */
export function throwIfError(error: DbError, what: string): void {
  if (error) throw new Error(`Could not load ${what}: ${error.message}`);
}
