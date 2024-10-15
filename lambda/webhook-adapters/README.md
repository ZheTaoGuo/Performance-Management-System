# AWS Lambda Projects for Webhook Adapters

Each folder in this directory contains a separate AWS Lambda project. Each project is a webhook adapter that are used to receive webhook events from the various services that we integrate with..

The reason for using a single level of folders is to keep the directory structure flat and to avoid deep nesting to make it easier to navigate and find the relevant files. This is especially important when working with AWS Lambda functions as the file structure is important for the deployment process, particularly when using IaC tools like AWS CloudFormation / Terraform.

## Supported Services

See the notion wiki on [Jira & GitLab Adapters](https://www.notion.so/Jira-GitLab-Adapters-Wiki-14e27cdb574244ec841844551391cf8f?pvs=4) for more details

- [`./gitlab`](./gitlab) - GitLab
- [`./jira`](./jira) - Jira Cloud

## Development, Testing and Deployment

For each of the projects, refer to the respective README.md file in the project folder for more details on how to develop, test and deploy the webhook adapter.
