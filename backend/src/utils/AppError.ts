export type ErrorField =
  | 'name'
  | 'email'
  | 'password'
  | 'value'
  | 'reading_date'
  | 'slot';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly field?: ErrorField;

  constructor(message: string, statusCode: number, field?: ErrorField) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.field = field;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
