import { env } from "@/config/env";

interface ApiErrorBody {
  error?: {
    message?: string;
  };
}

const buildUrl = (path: string, searchParams?: URLSearchParams) => {
  const url = new URL(path, `${env.apiBaseUrl}/`);
  if (searchParams !== undefined && searchParams.size > 0) {
    url.search = searchParams.toString();
  }
  return url;
};

const readErrorMessage = async (response: Response) => {
  let message = `Request failed with status ${response.status}`;
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body.error?.message) {
      message = body.error.message;
    }
  } catch {}
  return message;
};

export const apiGet = async <T>(
  path: string,
  searchParams?: URLSearchParams,
): Promise<T> => {
  const response = await fetch(buildUrl(path, searchParams));

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as T;
};

export const apiPost = async <T>(
  path: string,
  body: unknown,
  resultStatuses: readonly number[] = [],
): Promise<T> => {
  const response = await fetch(buildUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok && !resultStatuses.includes(response.status)) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as T;
};
