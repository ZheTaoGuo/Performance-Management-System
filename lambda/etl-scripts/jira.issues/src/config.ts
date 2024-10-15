type Primitive = 'string' | 'boolean' | 'number';

const getEnv = (envName: string, defaultValue?: any, type: Primitive = 'string') => {
  const envValue = process.env[envName];
  if (!envValue && !defaultValue) {
    throw new Error(`Missing required environment variable: ${envName}`);
  }
  const returnValue = envValue || defaultValue;
  if (type == 'number') return +returnValue;
  if (type == 'boolean') return String(returnValue).toLowerCase() === 'true';
  return returnValue;
};

export const env = {
  AWS_REGION: getEnv('AWS_REGION', 'ap-southeast-1'),
  SQS_URL_JIRA_ISSUES: getEnv('SQS_URL_JIRA_ISSUES', 'https://sqs.ap-southeast-1.amazonaws.com/533267424775/pts-jira-issue-queue.fifo'),
  SQS_MAX_ATTEMPTS: getEnv('SQS_MAX_ATTEMPTS', 2, 'number') as number,
  SQS_TIMEOUT_MS: getEnv('SQS_TIMEOUT_MS', 1000, 'number') as number,
  RDS_HOSTNAME: getEnv('RDS_HOSTNAME', 'rds-test-1.cteagc8suz1r.ap-southeast-1.rds.amazonaws.com'),
  RDS_USERNAME: getEnv('RDS_USERNAME', 'admin'),
  RDS_PASSWORD: getEnv('RDS_PASSWORD', 'admin123'),
  RDS_DATABASE: getEnv('RDS_DATABASE', 'jira_gitlab_database'),
  RDS_TIMEOUT_MS: getEnv('RDS_TIMEOUT_MS', 1000, 'number') as number,
  RDS_JIRA_SPRINTS_TABLE: getEnv('RDS_JIRA_SPRINTS_TABLE', 'jira_sprints'),
  RDS_JIRA_ISSUES_TABLE: getEnv('RDS_JIRA_ISSUES_TABLE', 'jira_issues'),
  ISSUE_TO_DO: getEnv('ISSUE_TO_DO', 'To Do'),
  ISSUE_IN_PROGRESS: getEnv('ISSUE_IN_PROGRESS', 'In Progress'),
  ISSUE_DONE: getEnv('ISSUE_DONE', 'Done'),
};
