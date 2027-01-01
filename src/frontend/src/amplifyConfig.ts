import { Amplify } from 'aws-amplify';
import { getSession } from './session';

export function configureAmplify(config: { backendAPI: string }) {
  Amplify.configure(
    { API: { REST: { backend: { endpoint: config.backendAPI } } } },
    {
      API: {
        REST: {
          headers: async (): Promise<Record<string, string>> => {
            const s = getSession();

            return s ? { Authorization: s.token } : {};
          },
        },
      },
    },
  );
}
