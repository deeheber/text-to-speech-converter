import { post } from 'aws-amplify/api';
import type { LoginResponse } from '../../types';

type RequestError = {
  name?: string;
  message?: string;
  response?: { statusCode: number; body?: string };
};

export async function login(password: string) {
  const { response } = post({
    apiName: 'backend',
    path: '/login',
    options: { body: { password } },
  });
  const result = await response;

  return (await result.body.json()) as LoginResponse;
}

export function requestError(err: unknown): RequestError {
  return typeof err === 'object' && err !== null ? err : {};
}

export function isAuthError(err: unknown) {
  const status = requestError(err).response?.statusCode;

  return status === 401 || status === 403;
}
