export type APIErrorEnvelope = {
  error: {
    code: string;
    message: string;
    request_id?: string;
  };
};

export class APIError extends Error {
  status: number;
  code: string;
  requestID?: string;

  constructor(status: number, code: string, message: string, requestID?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestID = requestID;
  }
}
