/** Error previsto, cuyo mensaje puede mostrarse al usuario. */
export class AppError extends Error {
  override readonly name = 'AppError';
}
