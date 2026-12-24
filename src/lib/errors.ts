/** An error whose message is written for the user and safe to display. */
export class UserError extends Error {
  constructor(message: string, readonly fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "UserError";
  }
}

/** Also used for records of other accounts, so that their existence is not revealed. */
export class NotFoundError extends UserError {
  constructor(message = "Không tìm thấy nội dung này.") {
    super(message);
    this.name = "NotFoundError";
  }
}
