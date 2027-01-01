import type {
  APIGatewayRequestAuthorizerEventV2,
  APIGatewaySimpleAuthorizerResult,
} from 'aws-lambda';
import { getSecret } from './secrets.ts';
import { verifyToken } from './token.ts';

export const handler = async (
  event: APIGatewayRequestAuthorizerEventV2,
): Promise<APIGatewaySimpleAuthorizerResult> => {
  console.log(
    'Authorizer invoked',
    event.requestContext?.requestId,
    event.routeKey,
  );

  try {
    const signing = await getSecret(process.env.SIGNING_KEY_SECRET_ARN!);
    const nowSec = Math.floor(Date.now() / 1000);

    return {
      isAuthorized: verifyToken(signing, event.headers?.authorization, nowSec),
    };
  } catch (err) {
    console.error('Authorizer failed', (err as Error).name);

    return { isAuthorized: false };
  }
};
