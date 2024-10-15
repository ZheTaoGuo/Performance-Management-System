# AWS Lambda Projects

This is a collection of AWS Lambda projects that will be used in the Performance Tracking System.s

## Project Structure

```zsh
lambda
├── etl-scripts
│   ├── gitlab.rate.undesirable_mr
│   │   ├── scripts
│   │   └── src
│   ├── jira.count.sprint_story_point
│   │   ├── scripts
│   │   └── src
│   └── ...
└── webhook-adapters
    ├── gitlab
    │   ├── scripts
    │   └── src
    └── jira
        ├── scripts
        └── src
```

There are 2 main types of technical concerns:

1. ETL Scripts - Contains scripts that will be used to extract, transform and load data from DocumentDB to RDS
2. Webhook Adapters - Contains scripts that will be used to handle webhooks from GitLab and Jira

In each concerns, there are individual lambda projects that will be used to handle the respective tasks. This will be knwon as `subprojects`.

Each `subprojects` will have a `scripts` and `src` directory. The `scripts` directory will contain the scripts that will be used to deploy the lambda function. The `src` directory will contain the source code of the lambda function.

See the `README.md` in each `subprojects` for more details.

See also [`.template`](./.templates) directory for language specific templates for lambda projects.

## Deployment

All lambda projects will be deployed by packaging then zipping the relevant code & packages _(by either running `npm run dist` or `poetry run dist` - see subproject READMEs for more detail)_ then uploading to the AWS Console.

### Lambda Naming Convention

```text
pts-<project>-<concern>
```

Where:

- `project` is the succinct name of the project
- `concern` is the type of concern (e.g. `etl`, `webhook`)

Examples:

- `pts-etl-gitlab-rate-undesirable-mr`
- `pts-webhook-jira`

### Lambda Runtime

- `python 3.12` OR
- `node.js 20.x`

### Lambda Handler

- `lambda.handler`

> **Note:**
> This is NOT the default handler when creating a new lambda function in AWS Console, you need to manually set this in the AWS Console

### Lambda IAM Role

- `smu-lambda-execution-role-docdb` or
- `smu-lambda-execution-role-sqs-rds`

> **Note:**
> This is NOT the default role when creating a new lambda function in AWS Console, you need to manually set this in the AWS Console

### Lambda Environment Variables

1. see respective `.env.example` in each project
2. Update the environment variables in the AWS Console

### Lambda VPC

Set to `enabled` and assigned with the respective VPC, Subnets and Security Groups

### Other Lambda Configurations

- Lambda timeout: `3s`
- Lambda memory: `128MB`
- Lambda Ephemeral Storage: `512MB`
