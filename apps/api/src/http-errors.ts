export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function forbidden(message = "Acesso negado.") {
  return new HttpError(403, message);
}

export function unauthorized(message = "Não autenticado.") {
  return new HttpError(401, message);
}