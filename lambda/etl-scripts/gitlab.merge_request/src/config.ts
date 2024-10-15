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

export const env = {
  AWS_REGION: getEnv('AWS_REGION', 'ap-southeast-1'),
  SQS_URL_GL_MR: getEnv('SQS_URL_GL_MR', ''),
  SQS_TIMEOUT_MS: getEnv('SQS_TIMEOUT_MS', 1000, 'number') as number,
  SQS_MAX_ATTEMPTS: getEnv('SQS_MAX_ATTEMPTS', 2, 'number') as number,
  RDS_HOSTNAME: getEnv('RDS_HOSTNAME', 'localhost'),
  RDS_USERNAME: getEnv('RDS_USERNAME', 'root'),
  RDS_PASSWORD: getEnv('RDS_PASSWORD', 'changeme'),
  RDS_DATABASE: getEnv('RDS_DATABASE', 'test'),
  RDS_TIMEOUT_MS: getEnv('RDS_TIMEOUT_MS', 1000, 'number') as number,
  RDS_GL_MERGE_REQUEST_TABLE: getEnv('RDS_GL_MERGE_REQUEST_TABLE', 'gitlab_merge_requests'),
  RDS_GL_MERGE_REQUEST_HISTORY_TABLE: getEnv(
    'RDS_GL_MERGE_REQUEST_HISTORY_TABLE',
    'gitlab_merge_request_history',
  ),
  RDS_GL_MERGE_REQUEST_ASSIGNEE_TABLE: getEnv(
    'RDS_GL_MERGE_REQUEST_ASSIGNEE_TABLE',
    'gitlab_merge_request_assignees',
  ),
  RDS_GL_MERGE_REQUEST_REVIEWER_TABLE: getEnv(
    'RDS_GL_MERGE_REQUEST_REVIEWER_TABLE',
    'gitlab_merge_request_reviewers',
  ),
};
