import { DeleteMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import type { SQSRecord } from 'aws-lambda';
import { env } from './config';

export const sqs = new SQSClient({
  region: env.AWS_REGION,
  maxAttempts: env.SQS_MAX_ATTEMPTS,
  requestHandler: new NodeHttpHandler({
    connectionTimeout: env.SQS_TIMEOUT_MS,
    socketTimeout: env.SQS_TIMEOUT_MS,
  }),
});

/**
 * Deletes the message on SQS to mark it as processed
 */
export async function sqsDeleteMessage(receiptHandle: SQSRecord['receiptHandle'], sqsUrl: string) {
  const param = {
    QueueUrl: sqsUrl,
    ReceiptHandle: receiptHandle,
  };
  console.log('SQS: Deleting message with param:', param);
  const cmd = new DeleteMessageCommand(param);
  try {
    const result = await sqs.send(cmd);
    console.log('SQS: DeleteMessageCommand Result:', result);
  } catch (e) {
    console.error('SQS: DeleteMessageCommand Error:', e);
  }
}
