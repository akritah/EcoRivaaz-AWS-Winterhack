import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const region = process.env.AWS_REGION ?? "ap-south-1";
export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), { marshallOptions: { removeUndefinedValues: true } });
export const s3 = new S3Client({ region });
const sns = new SNSClient({ region });
export const TABLE = process.env.TABLE_NAME ?? "EcoRiwaaz";
export const BUCKET = process.env.BUCKET_NAME ?? "";
export const TOPIC = process.env.TOPIC_ARN ?? "";

/**
 * Single-table design (no scans anywhere):
 *  WEDDING#id | STATE            full wedding state (events, zones, matrix, plan)
 *  WEDDING#id | LISTING#id       surplus listing
 *  WEDDING#id | DONATION#id      donation, gsi1pk = INBOX#<city> while LISTED, NGOWORK#<ngoId> once accepted
 *  WEDDING#id | REPORT#ts        generated report metadata
 *  NGO#id     | PROFILE         NGO profile, gsi1pk = NGOCITY#<city>
 *  REMINDER#yyyy-mm-dd | <id>    reminder item (queried by EventBridge-triggered Lambda)
 */
export const put = (Item: Record<string, any>) => ddb.send(new PutCommand({ TableName: TABLE, Item }));
export const get = async (pk: string, sk: string) => (await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk, sk } }))).Item;
export const queryPk = async (pk: string, skPrefix?: string) =>
  (await ddb.send(new QueryCommand({ TableName: TABLE, KeyConditionExpression: skPrefix ? "pk = :p AND begins_with(sk, :s)" : "pk = :p",
    ExpressionAttributeValues: skPrefix ? { ":p": pk, ":s": skPrefix } : { ":p": pk } }))).Items ?? [];
export const queryGsi1 = async (gsi1pk: string) =>
  (await ddb.send(new QueryCommand({ TableName: TABLE, IndexName: "gsi1", KeyConditionExpression: "gsi1pk = :p", ExpressionAttributeValues: { ":p": gsi1pk } }))).Items ?? [];
export const setAttrs = (pk: string, sk: string, attrs: Record<string, any>) => {
  const names: any = {}, vals: any = {}; const parts = Object.keys(attrs).map((k, i) => { names[`#k${i}`] = k; vals[`:v${i}`] = attrs[k]; return `#k${i} = :v${i}`; });
  return ddb.send(new UpdateCommand({ TableName: TABLE, Key: { pk, sk }, UpdateExpression: "SET " + parts.join(", "), ExpressionAttributeNames: names, ExpressionAttributeValues: vals }));
};

export async function notify(subject: string, message: Record<string, any>, attributes: Record<string, string> = {}) {
  if (!TOPIC) { console.log(JSON.stringify({ level: "INFO", notify: subject, message })); return; } // in-app notifications still work via DynamoDB
  await sns.send(new PublishCommand({ TopicArn: TOPIC, Subject: subject.slice(0, 99), Message: JSON.stringify(message),
    MessageAttributes: Object.fromEntries(Object.entries(attributes).map(([k, v]) => [k, { DataType: "String", StringValue: v }])) }));
}
export const presignPut = (Key: string, ContentType: string) => getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key, ContentType }), { expiresIn: 300 });
export const presignGet = (Key: string) => getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key }), { expiresIn: 900 });
export const putObject = (Key: string, Body: Uint8Array, ContentType: string) => s3.send(new PutObjectCommand({ Bucket: BUCKET, Key, Body, ContentType }));
