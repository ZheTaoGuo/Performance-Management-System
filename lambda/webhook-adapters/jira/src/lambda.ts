import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { MongoClient } from 'mongodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { NodeHttpHandler } from '@smithy/node-http-handler';

type LambdaFunctionUrlEvent = APIGatewayProxyEventV2;
type LambdaFunctionUrlResult = APIGatewayProxyResultV2;

// Helper function to get env var
type Primitive = 'string' | 'boolean' | 'number';

const getEnv = (
  envName: string,
  defaultValue?: string | boolean | number,
  type: Primitive = 'string',
) => {
  const envValue = process.env[envName];
  const returnVal = envValue ?? defaultValue;

  if (!returnVal) {
    throw new Error(`Missing env var for '${envName}'`);
  }

  if (type === 'number') {
    return +returnVal;
  }

  if (type === 'boolean') {
    return String(returnVal).toLowerCase() === 'true';
  }

  return returnVal;
};

// docDB vars
const DOCDB_URI = getEnv('DOCDB_URI') as string;
const DOCDB_TLS_CA_FILE = getEnv('DOCDB_TLS_CA_FILE') as string;
const DB_NAME_JIRA = getEnv('DB_NAME_JIRA', 'jira') as string;
const DB_NAME_EVENTS = getEnv('DB_NAME_EVENTS', 'events') as string;
const DB_NAME_ERRORS = getEnv('DB_NAME_ERRORS', 'errors') as string;
const COLLECTION_NAME_ISSUES = getEnv('COLLECTION_NAME_ISSUES', 'issues') as string;
const COLLECTION_NAME_SPRINTS = getEnv('COLLECTION_NAME_SPRINTS', 'sprints') as string;

// SNS vars
const AWS_REGION = getEnv('AWS_REGION', 'ap-southeast-1') as string;
const SNS_TOPIC_ARN_ISSUES = getEnv('SNS_TOPIC_ARN_JIRA_ISSUES') as string;
const SNS_TOPIC_ARN_SPRINTS = getEnv('SNS_TOPIC_ARN_JIRA_SPRINTS') as string;

// Setup vars
const DOCDB_CONNECTION_TIMEOUT = getEnv('DOCDB_CONNECTION_TIMEOUT', 2500) as number;
const DOCDB_SERVER_SELECTION_TIMEOUT = getEnv('DOCDB_SERVER_SELECTION_TIMEOUT', 2500) as number;

const SNS_MAX_ATTEMPTS = getEnv('SNS_MAX_ATTEMPTS', 2) as number;
const SNS_CONNECTION_TIMEOUT = getEnv('SNS_CONNECTION_TIMEOUT', 1000) as number;
const SNS_SOCKET_TIMEOUT = getEnv('SNS_SOCKET_TIMEOUT', 1000) as number;

// docDB setup
const docDbClient = new MongoClient(DOCDB_URI, {
  connectTimeoutMS: DOCDB_CONNECTION_TIMEOUT,
  serverSelectionTimeoutMS: DOCDB_SERVER_SELECTION_TIMEOUT,
  retryWrites: false,
  tls: true,
  tlsCAFile: DOCDB_TLS_CA_FILE,
});

// SNS setup
const snsClient = new SNSClient({
  region: AWS_REGION,
  maxAttempts: SNS_MAX_ATTEMPTS,
  requestHandler: new NodeHttpHandler({
    connectionTimeout: SNS_CONNECTION_TIMEOUT,
    socketTimeout: SNS_SOCKET_TIMEOUT,
  }),
});

// constants
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const returnHeader = { 'content-type': 'application/json' };

// lambda handler
export async function handler(event: LambdaFunctionUrlEvent): Promise<LambdaFunctionUrlResult> {
  if (event.requestContext.http.method !== 'POST') {
    return {
      statusCode: HTTP_BAD_REQUEST,
      headers: returnHeader,
      body: JSON.stringify({ message: 'Method not allowed' }, null, 2),
    };
  }

  if (!event.body) {
    return {
      statusCode: HTTP_BAD_REQUEST,
      headers: returnHeader,
      body: JSON.stringify({ message: 'Body is required' }, null, 2),
    };
  }
  const payload = JSON.parse(event.body);

  try {
    // Send data to events database, jira collection
    const eventsDbResult = await docDbClient
      .db(DB_NAME_EVENTS)
      .collection(DB_NAME_JIRA)
      .insertOne(payload);
    console.log('Events db insert result: ', eventsDbResult);

    // Check event type and return which collection and sns topic to use
    const metadata = getEventFamilyMetadataFromEvent(payload.webhookEvent);
    console.log('Result from getEventFamilyMetadataFromEvent function: ', metadata);

    if (!metadata) {
      // metadata = undefined
      console.log('Unrecognized jira event: ', payload.webhookEvent);

      return {
        // webhook event recorded in events db, not recorded in jira db
        statusCode: HTTP_OK,
        headers: returnHeader,
        body: JSON.stringify({ message: 'Webhook event recorded' }, null, 2),
      };
    }

    // Send data to jira db
    const jiraDbResult = await docDbClient
      .db(DB_NAME_JIRA)
      .collection(metadata.collectionName)
      .insertOne(payload);
    console.log('Jira db insert result: ', jiraDbResult);

    // Publish to sns
    await publishToSNS(JSON.stringify(payload), metadata.snsTopicArn);

    return {
      statusCode: HTTP_OK,
      headers: returnHeader,
      body: JSON.stringify({ message: 'Webhook event recorded' }, null, 2),
    };
  } catch (error) {
    console.error('Error message: ', error);

    // Send data to errors database, jira collection
    const errorDbResult = await docDbClient
      .db(DB_NAME_ERRORS)
      .collection(DB_NAME_JIRA)
      .insertOne(payload);
    console.log('Errors db insert result: ', errorDbResult);

    return {
      statusCode: HTTP_INTERNAL_SERVER_ERROR,
      headers: returnHeader,
      body: JSON.stringify({ message: 'Unknown error' }, null, 2),
    };
  }
}

// Helper functions
async function publishToSNS(msg: string, topicArn: string) {
  console.log(`Starting publishToSNS function with message: ${msg} and topicArn: ${topicArn}`);
  const params = {
    Message: msg,
    MessageGroupId: DB_NAME_JIRA,
    TopicArn: topicArn,
  };
  try {
    const command = new PublishCommand(params);
    const snsResult = await snsClient.send(command);
    console.log('SNS publish result: ', snsResult);
  } catch (error) {
    console.error('SNS publish error: ', error);
  }
}

function getEventFamilyMetadataFromEvent(event: string) {
  console.log('Starting getEventFamilyMetadataFromEvent function with event: ', event);

  const issueArr = [
    'jira:issue_created',
    'jira:issue_updated',
    'jira:issue_deleted',
    'jira:worklog_updated',
  ];
  const sprintArr = [
    'sprint_created',
    'sprint_started',
    'sprint_updated',
    'sprint_closed',
    'sprint_deleted',
  ];

  if (issueArr.includes(event)) {
    return {
      collectionName: COLLECTION_NAME_ISSUES,
      snsTopicArn: SNS_TOPIC_ARN_ISSUES,
    };
  }

  if (sprintArr.includes(event)) {
    return {
      collectionName: COLLECTION_NAME_SPRINTS,
      snsTopicArn: SNS_TOPIC_ARN_SPRINTS,
    };
  }
  return;
}
