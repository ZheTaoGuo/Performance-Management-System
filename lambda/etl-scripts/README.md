# AWS Lambda Projects for ETL

Each folder in this directory contains a separate AWS Lambda project. Each project is responsible for a specific ETL task to obtain data for a particular metric.

The reason for using a single level of folders is to keep the directory structure flat and to avoid deep nesting to make it easier to navigate and find the relevant files. This is especially important when working with AWS Lambda functions as the file structure is important for the deployment process, particularly when using IaC tools like AWS CloudFormation / Terraform.

## Naming Conventions

Lambda project folders should be named in the following format and kept to be within `40 characters` in length for readability and consistency.

```text
<platform>.<aggregation>.<metric>
```

Where:

- `<aggregation>` refers to a `_` delimited name of the aggregation method used to measure the metric. See [Aggregation Operators](#aggregation-operators)
- `<metric>` refers to a `_` delimited name of the metric being measured

Eg:

- `jira.count.story_points_per_sprint`: Story points delivered per sprint
  - `count` refers to the aggregation method that returns the number in the group or window.
  - `story_points_per_sprint` refers to the metric being measured
- `gitlab.deriv.test_coverage`: Average percentage change of test coverage introduced by a particular engineer
  - `deriv` refers to the aggregation method `derivative` that returns the average rate of change within the specified window.
  - `test_coverage` refers to the metric being measured

## Aggregation Operators

Incoming webhook events are stored in MongoDB-compatible DocumentDB. The [aggregation operators](https://www.mongodb.com/docs/manual/reference/operator/aggregation/) are then used in [aggregation pipelines](https://www.mongodb.com/docs/manual/core/aggregation-pipeline/) to calculate the metric from the raw data.

A non-exhaustive list of aggregation operators include:

- `count`: Returns the number of documents that match the query
- `avg`: Returns the average value of the numeric values
- `sum`: Returns the sum of the numeric values
- `derivative`: Returns the average rate of change within the specified window.

Refer to the MongoDB [documentation on aggregation operators](https://www.mongodb.com/docs/manual/reference/operator/aggregation/) for more information.

## Development, Testing and Deployment

For each of the projects, refer to the respective README.md file in the project folder for more details on how to develop, test and deploy the webhook adapter.
