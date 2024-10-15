export type GitlabMergeRequestTable = {
  project_id: number;
  iid: number;
  jira_issue_id?: string;
  jira_sprint_id?: number;
  suggestion_count?: number;
  test_coverage?: number;
};

export type GitlabMergeRequestHistoryTable = {
  gitlab_merge_requests_project_id: number;
  gitlab_merge_requests_iid: number;
  merge_status: string;
  detailed_merge_status: string;
  state: string;
  action: string;
  actioned_by_gitlab_user_id: number;
  status_updated_at: Date;
};

export type GitlabMergeRequestAssigneeTable = {
  gitlab_merge_requests_project_id: number;
  gitlab_merge_requests_iid: number;
  assignee_gitlab_user_id: number;
};

export type GitlabMergeRequestReviewerTable = {
  gitlab_merge_requests_project_id: number;
  gitlab_merge_requests_iid: number;
  reviewer_gitlab_user_id: number;
};
