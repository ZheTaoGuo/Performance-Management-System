import { default as k } from 'knex';
import { env } from './config';

const knex = k({
  client: 'mysql2',
  connection: {
    host: env.RDS_HOSTNAME,
    user: env.RDS_USERNAME,
    password: env.RDS_PASSWORD,
    database: env.RDS_DATABASE,
    connectTimeout: env.RDS_TIMEOUT_MS,
  },
});

export const transactionProvider = knex.transactionProvider();

/**
 * Write relevant webhook event data to the relational database
 */
export async function rdsInsertOneOrMany({
  tableName,
  oneOrManyObjToInsert,
  isTransaction = true,
}: {
  tableName: string;
  oneOrManyObjToInsert: any;
  isTransaction?: boolean;
}) {
  console.log('RDS: inserting object:', oneOrManyObjToInsert);
  const queryBuilder = isTransaction ? await transactionProvider() : knex;
  const result = await queryBuilder(tableName).insert(oneOrManyObjToInsert).onConflict().merge();
  console.log('RDS: insert result:', result);
}
