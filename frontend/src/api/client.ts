import { clearToken, getToken } from '../auth/token';

// An error from the backend, with per-field messages for 400 validation errors
export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean; // send the JWT (default true)
}

// Called when the gateway rejects the token (expired / invalid)
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

export async function request<T>(path: string, { method = 'GET', body, auth = true }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the API gateway is running.');
  }

  if (response.status === 401 && auth) {
    clearToken();
    onUnauthorized();
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

// patient-service returns {"field": "message"} for 400 and {"message": "..."} for 404/409
async function toApiError(response: Response): Promise<ApiError> {
  const data = (await response.json().catch(() => null)) as Record<string, string> | null;

  if (response.status === 400 && data && !data.message) {
    return new ApiError(400, 'Please correct the highlighted fields.', data);
  }
  return new ApiError(response.status, data?.message || defaultMessage(response.status));
}

function defaultMessage(status: number): string {
  switch (status) {
    case 400: return 'The request was invalid.';
    case 401: return 'Invalid email or password.';
    case 403: return 'You do not have permission to do this.';
    case 404: return 'The requested record was not found.';
    case 503: return 'A service is temporarily unavailable. Please try again shortly.';
    default: return `Something went wrong (error ${status}). Please try again.`;
  }
}
