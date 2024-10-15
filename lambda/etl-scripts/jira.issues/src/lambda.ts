import { SNSMessage, SQSBatchItemFailure, SQSBatchResponse, SQSEvent, Context } from 'aws-lambda';
import { env } from './config';
import { rdsInsertAndUpdatePayload, checkIfIssueHasBeenReopened, retrieveIssueWorkStartedDt } from './rds';
import { sqsDeleteMessage } from './sqs';
import type { JiraIssuesTable, JiraIssueObj } from './types';

function jiraIssuesSprintId(jiraIssuesWebHookEvent: JiraIssueObj) {
  const jiraSprintDetailsObject = jiraIssuesWebHookEvent.issue.fields.customfield_10003;
  if (jiraSprintDetailsObject && jiraSprintDetailsObject.length > 0) {
    return jiraSprintDetailsObject.pop()!.id;
  }
  return null;
}

function jiraIssuesAssigneeJiraUserId(jiraIssuesWebHookEvent: JiraIssueObj) {
  const assigneeObject = jiraIssuesWebHookEvent.issue.fields.assignee;
  return assigneeObject && assigneeObject.accountId;
}

function jiraIssuesReporterJiraUserId(jiraIssuesWebHookEvent: JiraIssueObj) {
  const reporterObject = jiraIssuesWebHookEvent.issue.fields.reporter;
  return reporterObject && reporterObject.accountId;
}

function jiraIssuesCreatedDateTime(jiraIssuesWebHookEvent: JiraIssueObj) {
  return new Date(jiraIssuesWebHookEvent.issue.fields.created);
}

/**
 * When Issue state changes from To Do -> In Progress in a sprint for the first time 
 */
async function jiraIssuesWorkStartedDateTime(jiraIssuesWebHookEvent: JiraIssueObj) {
  let workStartedUTCFormat = null;
  const jiraIssueId = jiraIssuesWebHookEvent.issue.id;
  const isIssueFirstStarted = 
      await isFirstTimeToDoInProgress(jiraIssuesWebHookEvent);
  if (isIssueFirstStarted) {
      let workStartedTime = jiraIssuesWebHookEvent.issue.fields.updated;
      workStartedUTCFormat = new Date(workStartedTime);
      return workStartedUTCFormat;
  } else {
      workStartedUTCFormat = await retrieveIssueWorkStartedDt(jiraIssueId);
      return workStartedUTCFormat;
  }
}

async function isFirstTimeToDoInProgress(jiraIssuesWebHookEvent: JiraIssueObj) {
  const jiraIssueStatusChange = jiraIssuesWebHookEvent.changelog.items;
  const jiraIssueId = jiraIssuesWebHookEvent.issue.id;
  const isIssueReopened = await checkIfIssueHasBeenReopened(jiraIssueId);
  const { ISSUE_TO_DO, ISSUE_IN_PROGRESS } = env;
  if (!jiraIssueStatusChange) {
    return false;
  }
  for (const item of jiraIssueStatusChange) {
    if (item.fromString === ISSUE_TO_DO && item.toString === ISSUE_IN_PROGRESS 
        && !isIssueReopened) {
          return true;
    }
  }
}
/**
 * When issue is resolved and jira issue status changes from In Progress -> Done
 */
function jiraIssuesWorkResolvedDateTime(jiraIssuesWebHookEvent: JiraIssueObj) {
  const isCompleted = jiraIssuesWebHookEvent.changelog.items.some(
    (item: any) => item.fromString === env.ISSUE_IN_PROGRESS && item.toString === env.ISSUE_DONE
  );
  const resolutionDateField = jiraIssuesWebHookEvent.issue.fields.resolutiondate;
  const resolutionDate = resolutionDateField && new Date(resolutionDateField);
  return isCompleted ? resolutionDate : null;
}

function jiraIssuesIsReopened(jiraIssuesWebHookEvent: JiraIssueObj) {
  const { ISSUE_DONE, ISSUE_TO_DO, ISSUE_IN_PROGRESS } = env;
  return jiraIssuesWebHookEvent.changelog.items.some(
    (item:any) => item.fromString === ISSUE_DONE && (item.toString === ISSUE_IN_PROGRESS || item.toString === ISSUE_TO_DO)
  );
}

async function parseWebHookEvent(jiraIssuesWebHookEvent: JiraIssueObj): Promise<JiraIssuesTable> {
  console.log('Parsing Jira Issues Webhook Event:', jiraIssuesWebHookEvent);
  const eventType = jiraIssuesWebHookEvent.issue_event_type_name;
  console.log('Event Type:', eventType);
  
  const issueObj = jiraIssuesWebHookEvent.issue;
  const jiraIssuesId: string = issueObj.id;
  const jiraIssuesType: string = issueObj.fields.issuetype.name;
  
  //Customfield_10740 is the field for story points in the jira webhook event
  const jiraIssuesStoryPoints: number = issueObj.fields.customfield_10740;
  const jiraSeverity: string = issueObj.fields.priority.name;
  
  const jiraIssuesPayLoad: JiraIssuesTable = {
    id: jiraIssuesId,
    sprint_id: jiraIssuesSprintId(jiraIssuesWebHookEvent),
    issue_type: jiraIssuesType,
    story_points: jiraIssuesStoryPoints,
    severity: jiraSeverity,
    assignee_jira_user_id: jiraIssuesAssigneeJiraUserId(jiraIssuesWebHookEvent),
    reporter_jira_user_id: jiraIssuesReporterJiraUserId(jiraIssuesWebHookEvent),
    issue_created_dt: jiraIssuesCreatedDateTime(jiraIssuesWebHookEvent),
    work_started_dt: await jiraIssuesWorkStartedDateTime(jiraIssuesWebHookEvent),
    work_resolved_dt: jiraIssuesWorkResolvedDateTime(jiraIssuesWebHookEvent),
    is_reopened: jiraIssuesIsReopened(jiraIssuesWebHookEvent),
  };
  return jiraIssuesPayLoad;
}

export async function handler(event: SQSEvent, context: Context): Promise<SQSBatchResponse> {
  console.log(
    [
      'Initializing function with',
      `\tEvent: ${JSON.stringify(event)}`,
      `\tContext: ${JSON.stringify(context)}`,
      `\tEnv: ${JSON.stringify({ ...env, RDS_PASSWORD: '***' })}`,
    ].join('\n'),
  );
  const batchItemFailures: SQSBatchItemFailure[] = [];
  let i = 0;
  try {
    for (; i < event.Records.length; i++) {
      let record = event.Records[i];
      if(!record) {
        throw new Error('Record is undefined or null')
      }
      console.log('Processing record:', record);
      const snsMessage: SNSMessage = JSON.parse(record.body);
      const jiraIssuesWebHookEvent = JSON.parse(snsMessage.Message);
      const jiraIssueObject = await parseWebHookEvent(jiraIssuesWebHookEvent);
      console.log('Objects to insert:', jiraIssueObject);

      await rdsInsertAndUpdatePayload({
        tableName: env.RDS_JIRA_ISSUES_TABLE,
        oneOrManyObjToInsert: jiraIssueObject,
        isTransaction: false,
      });

      console.log('RDS: Successfully inserted object');
      await sqsDeleteMessage(record.receiptHandle, env.SQS_URL_JIRA_ISSUES);
      }
    } catch (err) {
      console.error('Error processing record:', err);
      event.Records.slice(i - 1).map((r) => batchItemFailures.push({ itemIdentifier: r.messageId }));
    }
  return { batchItemFailures };
}
