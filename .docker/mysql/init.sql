CREATE TABLE IF NOT EXISTS departments (
    id VARCHAR(36) INT NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_department PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS employees (
    id VARCHAR(36) INT NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    `jiraUserId` VARCHAR(255) NOT NULL,
    `gitlabUserId` INT NOT NULL,
    `departmentId` INT NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_employees PRIMARY KEY (id),
    CONSTRAINT fk_employees_departments_departmentId FOREIGN KEY (`departmentId`) REFERENCES departments(id)
);
CREATE TABLE IF NOT EXISTS divisions (
    id VARCHAR(36) INT NOT NULL,
    `leadUserId` INT NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_divisions PRIMARY KEY (id),
    CONSTRAINT fk_divisions_leadUserId FOREIGN KEY (`leadUserId`) REFERENCES employees(id)
);
CREATE TABLE IF NOT EXISTS squads (
    id VARCHAR(36) INT NOT NULL,
    `divisionId` INT NOT NULL,
    `leadUserId` INT NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_squads PRIMARY KEY (id),
    CONSTRAINT fk_squads_employees_leadUserId FOREIGN KEY (`leadUserId`) REFERENCES employees(id)
);
CREATE TABLE IF NOT EXISTS jira_sprints (
    id INT NOT NULL, -- Jira sprint id from webhook
    `squadId` INT NOT NULL,
    `startDt` DATETIME NOT NULL,
    `durationDays` INT NOT NULL,
    `status` VARCHAR(255) NOT NULL,
    `bugCount` INT NULL,
    `criticalVulnerabilitiesCount` int NULL,
    `sprintCreatedDt` DATETIME NOT NULL,
    `sprintStartDt` DATETIME NULL,
    `sprintEndDt` DATETIME NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_jiraSprints PRIMARY KEY (id),
    CONSTRAINT fk_jiraSprints_squads_squadId FOREIGN KEY (`squadId`) REFERENCES squads(id)
);
CREATE TABLE IF NOT EXISTS jira_issues (
    id VARCHAR(255) NOT NULL, -- Jira issue id from webhook
    `sprintId` INT NULL,
    `storyPoints` INT NULL,
    `issueType` VARCHAR(255) NULL,
    `severity` VARCHAR(255) NULL,
    `assigneeJiraUserId` VARCHAR(255) NOT NULL,
    `reporterJiraUserId` VARCHAR(255) NOT NULL,
    `issueCreatedDt` DATETIME NOT NULL,
    `workStartedDt` DATETIME NULL,
    `workResolvedDt` DATETIME NULL,
    `isReopened` BOOL NOT NULL DEFAULT FALSE,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_jiraIssues PRIMARY KEY (id),
    CONSTRAINT fk_jiraIssues_jiraSprints_sprintId FOREIGN KEY (`sprintId`) REFERENCES jira_sprints(id)
);
CREATE TABLE IF NOT EXISTS gitlab_merge_requests (
    `projectId` INT NOT NULL,
    iid INT NOT NULL,
    `suggestionCount` INT NOT NULL DEFAULT 0,
    `testCoverage` FLOAT NULL,
    `jiraIssueId` VARCHAR(255) NULL,
    `jiraSprintId` INT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_gitlabMergeRequests PRIMARY KEY (`projectId`, iid),
    FOREIGN KEY (jiraIssueId) REFERENCES jira_issues(id),
    FOREIGN KEY (jiraSprintId) REFERENCES jira_sprints(id)
);
CREATE TABLE IF NOT EXISTS gitlab_merge_request_assignees (
    id VARCHAR(36) INT NOT NULL,
    `gitlabMergeRequestsProjectId` INT NOT NULL,
    `gitlabMergeRequestsIid` INT NOT NULL,
    `assigneeGitlabUserId` INT NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_gitlabMergeRequestAssignees PRIMARY KEY (id),
    CONSTRAINT fk_gitlabMergeRequestAssignees_pkGitlabMergeRequests FOREIGN KEY (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`
    ) REFERENCES gitlab_merge_requests(`projectId`, iid),
    CONSTRAINT UNIQUE (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`,
        `assigneeGitlabUserId`
    )
);
CREATE TABLE IF NOT EXISTS gitlab_merge_request_reviewers (
    id VARCHAR(36) INT NOT NULL,
    `gitlabMergeRequestsProjectId` INT NOT NULL,
    `gitlabMergeRequestsIid` INT NOT NULL,
    `reviewerGitlabUserId` INT NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_gitlabMergeRequestReviewers PRIMARY KEY (id),
    CONSTRAINT fk_gitlabMergeRequestReviewers_pkGitlabMergeRequests FOREIGN KEY (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`
    ) REFERENCES gitlab_merge_requests(`projectId`, iid),
    CONSTRAINT UNIQUE (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`,
        `reviewerGitlabUserId`
    )
);
CREATE TABLE IF NOT EXISTS gitlab_merge_request_comments (
    id INT NOT NULL, -- gitlab note id from webhook
    `gitlabMergeRequestsProjectId` INT NOT NULL,
    `gitlabMergeRequestsIid` INT NOT NULL,
    `commenterGitlabUserId` INT NOT NULL,
    body VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_gitlabMergeRequestsComments PRIMARY KEY (id),
    CONSTRAINT fk_gitlabMergeRequestComments_pkGitlabMergeRequests FOREIGN KEY (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`
    ) REFERENCES gitlab_merge_requests(`projectId`, iid)
);
CREATE TABLE IF NOT EXISTS gitlab_merge_request_history (
    id VARCHAR(36) INT NOT NULL,
    `gitlabMergeRequestsProjectId` INT NOT NULL,
    `gitlabMergeRequestsIid` INT NOT NULL,
    `action` VARCHAR(255) NOT NULL,
    `actionedByGitlabUserId` INT NOT NULL,
    `state` VARCHAR(255) NOT NULL,
    `mergeStatus` VARCHAR(255) NOT NULL,
    `detailedMergeStatus` VARCHAR(255) NOT NULL,
    `statusUpdatedAt` DATETIME NOT NULL,
    `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_gitlabMergeRequestsStatus PRIMARY KEY (id),
    CONSTRAINT fk_gitlabMergeRequestStatus_pkGitlabMergeRequests FOREIGN KEY (
        `gitlabMergeRequestsProjectId`,
        `gitlabMergeRequestsIid`
    ) REFERENCES gitlab_merge_requests(`projectId`, iid)
);
