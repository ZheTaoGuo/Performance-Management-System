import { default as k } from 'knex';
import { env } from './config';

const knex = k({
  client: 'mysql2',
  connection: {
    host: env.RDS_HOSTNAME,
    user: env.RDS_USERNAME,
    password: env.RDS_PASSWORD,
    database: env.RDS_DATABASE,
    connectTimeout: env.RDS_TIMEOUT_MS,
  },
});

export const transactionProvider = knex.transactionProvider();

/**
 * Write relevant webhook event data to the relational database
 */
export async function rdsInsertAndUpdatePayload({
  tableName,
  oneOrManyObjToInsert,
  isTransaction = true,
}: {
  tableName: string;
  oneOrManyObjToInsert: any;
  isTransaction?: boolean;
}) {
  console.log('RDS: inserting object:', oneOrManyObjToInsert);
  const queryBuilder = isTransaction ? await transactionProvider() : knex;
  const jiraIssueId = oneOrManyObjToInsert.id;

  const existingRecord = await queryBuilder(tableName).where({ id: jiraIssueId }).first();

  if (!!existingRecord) {
    console.log('Updating RDS Table:' + tableName + 'for Jira IssueId' + jiraIssueId);
    const result = await queryBuilder(tableName)
      .update(oneOrManyObjToInsert)
      .where({ id: jiraIssueId });
    console.log("RDS Update Result:", result)
  } else {
    console.log('Inserting into RDS Table:' + tableName + 'for Jira IssueId' + jiraIssueId);
    const result = await queryBuilder(tableName).insert(oneOrManyObjToInsert).onConflict().merge();
    console.log("RDS Insert Result:", result)
  }
}
/**
 * Query the database to check if the issue is currently reopened
 */
export async function checkIfIssueHasBeenReopened(jiraIssueId: string) {
  const queryresult = await knex('jira_issues').select('is_reopened').where({ id: jiraIssueId });
  const result = queryresult[0]?.is_reopened;
  return result === 1;
}

/**
 * Query the database to retrieve work started date time
 */
export async function retrieveIssueWorkStartedDt(jiraIssueId: string) {
  const queryResult = await knex('jira_issues')
    .select('work_started_dt')
    .where({ id: jiraIssueId });
  const result = queryResult[0]?.work_started_dt;
  return result;
}
