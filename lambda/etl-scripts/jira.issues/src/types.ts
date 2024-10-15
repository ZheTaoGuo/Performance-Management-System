export type JiraIssuesTable = {
  id: string;
  sprint_id: number | null;
  issue_type: string;
  story_points: number;
  severity: string;
  assignee_jira_user_id: number;
  reporter_jira_user_id: number;
  issue_created_dt: Date;
  work_started_dt: Date | null;
  work_resolved_dt: Date | null;
  is_reopened?: boolean;
};

export type JiraIssueObj = {
  issue_event_type_name: string;
  issue: {
  id: string;
  fields: {
    issuetype: {
      name: string;
    };
    customfield_10003: Array<{
      id: number;
    }>
    customfield_10740: number;
    priority: {
      name: string;
    };
    assignee: {
      accountId: number;
    }
    reporter: {
      accountId: number;
    }
    created: string;
    updated: string;
    resolutiondate: Date | null;
  }
  },
  changelog:{
    items: Array<{
      fromString: string;
      toString: string;
    }>;
  }
}