import {
  PollyClient,
  DescribeVoicesCommand,
  type DescribeVoicesCommandOutput,
} from '@aws-sdk/client-polly';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';

export const handler = async (
  message: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2<DescribeVoicesCommandOutput>> => {
  console.log('GetVoices invoked', {
    requestId: message.requestContext?.requestId,
    routeKey: message.routeKey,
  });

  let response: APIGatewayProxyResultV2<DescribeVoicesCommandOutput>;
  let statusCode;

  try {
    const client = new PollyClient({ region: process.env.AWS_REGION });
    const command = new DescribeVoicesCommand({
      Engine: 'standard',
      LanguageCode: 'en-US',
    });

    response = await client.send(command);
    console.log(response.Voices!.length);
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    console.log(
      `AN ERROR OCURRED: ${JSON.stringify(err.message, undefined, 2)}`,
    );
    statusCode = err.statusCode || 500;
    response = {
      statusCode,
      body: JSON.stringify(err.message),
    };
  }

  return response;
};
