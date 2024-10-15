# AWS Lambda Typescript Boilerplate Code

Clone this code for a quickstart to lambda function development with Typescript

## Features

- minified bundles (less space, faster startup, faster deployment)
- full source map support with readable stack traces
- the whole tool chain are just typescript files, no need to install additional tools like aws-cli or zip
- uses tsx to execute typescript files (which is also leveraging esbuild)

## Prerequisites

- node ^20.x
- npm ^8.x

## Commands

- `npm run build` create ./dist/lambda/lambda.js bundle
- `npm run zip` create the ./dist/lambda.zip from ./dist/lambda/lambda.js and ./dist/lambda/lambda.js.map
- `npm run dist` run all of the above steps

## Usage

### Installation

Run `npm ci` to install the required dependencies.

### Development

All code in `src/` will be compiled to `dist/` and then bundled to `dist/lambda/lambda.js` and `dist/lambda/lambda.js.map` when running `npm run build` or `npm run dist`.

The `dist/lambda.zip` created by running `npm run zip` or `npm run dist`, is what will be used to deploy as a lambda function.

`src/lambda.ts` is the entrypoint for the lambda function and the `handler` function will the main entry function that is called when the Lambda function is invoked.

While developing for lambda functions, it's CRITICAL to retain the same signature for the `handler` function (ie `lambda.handler`), as it's the entrypoint for the lambda function.

> You can tell the Lambda runtime which handler method to invoke by setting the handler parameter on your function's configuration.
>
> When you configure a function in Node.js, the value of the handler setting is the file name and the name of the exported handler module, separated by a dot. For example, the default value in the console is `index.handler` which calls `exports.handler` in `index.js`.
>
> See more on [Lambda function handler in Node.js](https://docs.aws.amazon.com/lambda/latest/dg/nodejs-handler.html?icmpid=docs_lambda_help)

### Deployment

1. Ensure that you're in the lambda project root directory (where the `package.json` file is located)
2. Run `npm run dist` to create the `dist/lambda.zip` file
3. Upload the `dist/lambda.zip` file to the AWS Lambda console
4. Set the Lambda Handler on Lambda console to `lambda.handler`
