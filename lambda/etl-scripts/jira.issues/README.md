# AWS Lambda Typescript Boilerplate Code

Clone this code for a quickstart to lambda function development with Typescript

## Features

- minified bundles (less space, faster startup, faster deployment)
- full source map support with readable stack traces
- the whole tool chain are just typescript files, no need to install additional tools like aws-cli or zip
- uses tsx to execute typescript files (which is also leveraging esbuild)

## Prerequisites

- run `npm ci`

## Commands

- `npm run build` create ./dist/lambda.js bundle
- `npm run zip` create the ./dist/lambda.zip from ./dist/lambda.js and ./dist/lambda.js.map
- `npm run dist` run all of the above steps
