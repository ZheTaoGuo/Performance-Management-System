import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, Context } from 'aws-lambda';
import { MongoClient, type Db } from 'mongodb';

type Primitive = 'string' | 'boolean' | 'number';

const getEnv = (envName: string, defaultValue?: any, type: Primitive = 'string') => {
  const envValue = process.env[envName];
  if (!envValue && !defaultValue) {
    throw new Error(`Missing env var for '${envName}'`);
  }
  const returnValue = envValue ?? defaultValue;

  // https://stackoverflow.com/a/14668510
  if (type === 'number') return +returnValue;
  if (type === 'boolean') return String(returnValue).toLowerCase() == 'true';
  return returnValue;
};

const GITLAB_TOKEN = getEnv('GITLAB_TOKEN');
const DOCDB_URI = getEnv('DOCDB_URI');
const DOCDB_TLS_CA_FILE = getEnv('DOCDB_TLS_CA_FILE');
const DOCDB_TIMEOUT_MS = getEnv('DOCDB_TIMEOUT_MS', 1000, 'number') as number;
const DB_NAME_EVENTS = getEnv('DB_NAME_EVENTS', 'events');
const DB_NAME_ERRORS = getEnv('DB_NAME_ERRORS', 'errors');
const DB_NAME_GITLAB = getEnv('DB_NAME_GITLAB', 'gitlab');
const AWS_REGION = getEnv('AWS_REGION', 'ap-southeast-1');
const COLLECTION_NAME_MERGE_REQUEST = getEnv('COLLECTION_NAME_MERGE_REQUEST', 'merge_request');
const COLLECTION_NAME_MERGE_REQUEST_COMMENT = getEnv(
  'COLLECTION_NAME_MERGE_REQUEST_COMMENT',
  'merge_request_comment',
);
const SNS_TOPIC_ARN_MERGE_REQUEST = getEnv('SNS_TOPIC_ARN_MERGE_REQUEST');
const SNS_TOPIC_ARN_MERGE_REQUEST_COMMENT = getEnv('SNS_TOPIC_ARN_MERGE_REQUEST_COMMENT');
const SNS_TIMEOUT_MS = getEnv('SNS_TIMEOUT_MS', 1000, 'number') as number;
const SNS_MAX_ATTEMPTS = getEnv('SNS_MAX_ATTEMPTS', 2, 'number') as number;

const docdb = new MongoClient(DOCDB_URI, {
  connectTimeoutMS: DOCDB_TIMEOUT_MS,
  serverSelectionTimeoutMS: DOCDB_TIMEOUT_MS,
  retryWrites: false, // DocumentDB doesn't support retryable writes
  tls: true, // DocumentDB requires TLS
  tlsCAFile: DOCDB_TLS_CA_FILE,
});

const sns = new SNSClient({
  region: AWS_REGION,
  maxAttempts: SNS_MAX_ATTEMPTS,
  requestHandler: new NodeHttpHandler({
    connectionTimeout: SNS_TIMEOUT_MS,
    socketTimeout: SNS_TIMEOUT_MS,
  }),
});

// AWS Lambda Function Urls are reusing types from APIGateway
// but many fields are not used or filled with default values
// see: https://docs.aws.amazon.com/lambda/latest/dg/urls-invocation.html
// It would be nice to have types with only the used fields and add them to:
// https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/aws-lambda
type LambdaFunctionUrlEvent = APIGatewayProxyEventV2;
type LambdaFunctionUrlResult = APIGatewayProxyResultV2;

type GitLabEventFamilyMetadata = {
  collectionName: string;
  snsTopicArn: string;
};

/**
 * Get the event family metadata from GitLab Webhook Event
 * @description Reference: https://docs.gitlab.com/ee/user/project/integrations/webhook_events.html
 */
function getEventFamilyMetadataFromEvent(event: any): GitLabEventFamilyMetadata | undefined {
  if (event.object_kind === 'merge_request') {
    return {
      collectionName: COLLECTION_NAME_MERGE_REQUEST,
      snsTopicArn: SNS_TOPIC_ARN_MERGE_REQUEST,
    };
  }
  if (event.object_kind === 'note' && !!event.merge_request) {
    return {
      collectionName: COLLECTION_NAME_MERGE_REQUEST_COMMENT,
      snsTopicArn: SNS_TOPIC_ARN_MERGE_REQUEST_COMMENT,
    };
  }
  return;
}

/**
 * Publish the webhook event to an Amazon SNS topic.
 */
async function publishToSNS(message: string, topicArn: string) {
  const params = {
    Message: message,
    MessageGroupId: DB_NAME_GITLAB,
    TopicArn: topicArn,
  };
  console.log('SNS: Publish Params:', params);
  const command = new PublishCommand(params);
  try {
    console.log('SNS: Publishing Messge:', message);
    const result = await sns.send(command);
    console.log('SNS: Publish Command Result:', result);
  } catch (e) {
    console.error('SNS: Publish Command Error:', e);
  }
}

/**
 * Write a new document to a MongoDB collection upon receiving a webhook event.
 */
async function writeToDb(db: Db, collectionName: string, body: any) {
  console.log(`DocDB: Inserting to '${db.databaseName}.${collectionName}'`);
  const result = await db.collection(collectionName).insertOne(body);
  console.log('DocDB: InsertOne Result:', result);
}

export async function handler(
  event: LambdaFunctionUrlEvent,
  context: Context,
): Promise<LambdaFunctionUrlResult> {
  console.log(
    `Starting handler function with event: ${JSON.stringify(event)} and context: ${JSON.stringify(context)}`,
  );
  if (!!GITLAB_TOKEN && event.headers && event.headers['x-gitlab-token'] !== GITLAB_TOKEN) {
    return {
      statusCode: 401,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Unauthorized' }, null, 2),
    };
  }

  if (event.requestContext.http.method !== 'POST') {
    return {
      statusCode: 400,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Method not allowed' }, null, 2),
    };
  }

  if (!event.body) {
    return {
      statusCode: 400,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'body is required' }, null, 2),
    };
  }

  const body = JSON.parse(event.body);
  console.log('Received GitLab Event:', body);

  try {
    await writeToDb(docdb.db(DB_NAME_EVENTS), DB_NAME_GITLAB, body);
    console.log('GitLab Event Type:', body.object_kind);
    const metadata = getEventFamilyMetadataFromEvent(body);
    if (!metadata) {
      // This is an unrecognized event type - ignoring as it was already recorded in events db
      console.log('Unrecognized GitLab Event:', body.object_kind);
      return {
        statusCode: 200,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: 'webhook event recorded' }, null, 2),
      };
    }
    const { collectionName, snsTopicArn } = metadata;
    await writeToDb(docdb.db(DB_NAME_GITLAB), collectionName, body);
    await publishToSNS(JSON.stringify(body), snsTopicArn);
    return {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'webhook event recorded' }, null, 2),
    };
  } catch (err) {
    console.error(err);
    await writeToDb(docdb.db(DB_NAME_ERRORS), DB_NAME_GITLAB, body);
  }

  return {
    statusCode: 500,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'unknown error' }, null, 2),
  };
}
