import type {
  Context,
  SNSMessage,
  SQSBatchItemFailure,
  SQSBatchResponse,
  SQSEvent,
} from 'aws-lambda';
import { env } from './config';
import { rdsInsertOneOrMany, transactionProvider } from './rds';
import { sqsDeleteMessage } from './sqs';
import type {
  GitlabMergeRequestAssigneeTable,
  GitlabMergeRequestHistoryTable,
  GitlabMergeRequestReviewerTable,
  GitlabMergeRequestTable,
} from './types';

type GitLabMergeRequestObjToInsert = {
  mergeRequestTableObj: GitlabMergeRequestTable;
  mergeRequestHistoryTableObj: GitlabMergeRequestHistoryTable;
  mergeRequestAssigneeTableObjs: GitlabMergeRequestAssigneeTable[];
  mergeRequestReviewerTableObjs: GitlabMergeRequestReviewerTable[];
};

/**
 * Reference: https://docs.gitlab.com/ee/user/project/integrations/webhook_events.html#merge-request-events
 * @param gitlabWebhookEvent MergeRequest webhook event object from Gitlab
 * @returns `{ table_name: data_to_insert }`
 */
function parseGitlabMergeRequestObjToInsert(
  gitlabWebhookEvent: any,
): GitLabMergeRequestObjToInsert {
  console.log('Parsing gitlabWebhookEvent:', gitlabWebhookEvent);

  const mergeRequestObj = gitlabWebhookEvent.object_attributes;
  if (!mergeRequestObj) {
    throw new Error('Unexpected error while parsing event: Missing "object_attributes"');
  }

  const actionedByUser = gitlabWebhookEvent.user;
  if (!actionedByUser || !actionedByUser.id) {
    throw new Error('Unexpected error while parsing event: Missing or malformed "user"');
  }

  const project_id: number = mergeRequestObj.target_project_id;
  const iid: number = mergeRequestObj.iid;
  const assignee_ids: number[] = mergeRequestObj.assignee_ids;
  const reviewer_ids: number[] = mergeRequestObj.reviewer_ids;

  const mergeRequestTableObj = { project_id, iid };

  const mergeRequestHistoryTableObj = {
    gitlab_merge_requests_iid: iid,
    gitlab_merge_requests_project_id: project_id,
    merge_status: mergeRequestObj.merge_status,
    detailed_merge_status: mergeRequestObj.detailed_merge_status,
    state: mergeRequestObj.state,
    action: mergeRequestObj.action,
    actioned_by_gitlab_user_id: actionedByUser.id,
    status_updated_at: new Date(mergeRequestObj.updated_at),
  };

  const mergeRequestAssigneeTableObjs: GitlabMergeRequestAssigneeTable[] = assignee_ids.map(
    (assignee_gitlab_user_id) => ({
      gitlab_merge_requests_project_id: project_id,
      gitlab_merge_requests_iid: iid,
      assignee_gitlab_user_id,
    }),
  );

  const mergeRequestReviewerTableObjs: GitlabMergeRequestReviewerTable[] = reviewer_ids.map(
    (reviewer_gitlab_user_id) => ({
      gitlab_merge_requests_project_id: project_id,
      gitlab_merge_requests_iid: iid,
      reviewer_gitlab_user_id,
    }),
  );

  const objsToInsert: GitLabMergeRequestObjToInsert = {
    mergeRequestTableObj,
    mergeRequestHistoryTableObj,
    mergeRequestAssigneeTableObjs,
    mergeRequestReviewerTableObjs,
  };
  console.log('Parse GitlabMergeRequestObject result:', objsToInsert);
  return objsToInsert;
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

  let record = event.Records.shift();
  try {
    while (!!record) {
      console.log('Processing record:', record);
      const snsMessage: SNSMessage = JSON.parse(record.body);
      const gitlabMergeRequestWebhookEvent = JSON.parse(snsMessage.Message);
      const objs = parseGitlabMergeRequestObjToInsert(gitlabMergeRequestWebhookEvent);

      await rdsInsertOneOrMany({
        tableName: env.RDS_GL_MERGE_REQUEST_TABLE,
        oneOrManyObjToInsert: objs.mergeRequestTableObj,
      });
      await Promise.all([
        await rdsInsertOneOrMany({
          tableName: env.RDS_GL_MERGE_REQUEST_HISTORY_TABLE,
          oneOrManyObjToInsert: objs.mergeRequestHistoryTableObj,
        }),
        await rdsInsertOneOrMany({
          tableName: env.RDS_GL_MERGE_REQUEST_ASSIGNEE_TABLE,
          oneOrManyObjToInsert: objs.mergeRequestAssigneeTableObjs,
        }),
        await rdsInsertOneOrMany({
          tableName: env.RDS_GL_MERGE_REQUEST_REVIEWER_TABLE,
          oneOrManyObjToInsert: objs.mergeRequestReviewerTableObjs,
        }),
      ]);

      console.log('RDS: transaction commit');
      const transaction = await transactionProvider();
      await transaction.commit();

      await sqsDeleteMessage(record.receiptHandle, env.SQS_URL_GL_MR);
      record = event.Records.shift();
    }
  } catch (err) {
    console.error('Error processing record:', err);

    console.log('RDS: transaction rollback');
    const transaction = await transactionProvider();
    transaction.isTransaction && (await transaction.rollback());
    event.Records.map((r) => batchItemFailures.push({ itemIdentifier: r.messageId }));
  }

  // empty batchItemFailures array is treated as a complete success
  // https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html#services-sqs-batchfailurereporting
  return { batchItemFailures };
}
