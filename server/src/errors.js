/* Ошибка с кодом для приложения. code — машинный, message — человеческий текст по-русски,
   action — что предложить человеку, чтобы он не упёрся в тупик (docs/scenarios.md). */
export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status; this.code = code; this.extra = extra;
  }
}
export const notFound = (what = 'Не найдено') => new AppError(404, 'not_found', what);
export const bad = (code, msg, extra) => new AppError(422, code, msg, extra);
