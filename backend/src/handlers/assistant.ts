// Malli: deterministic answers first. Amazon Bedrock is an optional enhancement (BEDROCK_MODEL_ID).
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { answer } from "../../../shared";
import { body, handler, json } from "../lib/http";
import { loadWedding } from "./weddings";

export const main = handler(async (e) => {
  const { weddingId, question } = body(e); const s = await loadWedding(weddingId);
  const base = answer(question, s);
  if (!process.env.BEDROCK_MODEL_ID) return json(200, { answer: base, source: "deterministic" });
  try {
    const out = await new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION ?? process.env.AWS_REGION }).send(new ConverseCommand({
      modelId: process.env.BEDROCK_MODEL_ID, system: [{ text: "You are Malli, a concise wedding sustainability helper. Use only the facts given. Never claim verified savings." }],
      messages: [{ role: "user", content: [{ text: `Facts: ${base}\nQuestion: ${question}` }] }], inferenceConfig: { maxTokens: 250 } }));
    return json(200, { answer: out.output?.message?.content?.[0]?.text ?? base, source: "bedrock" });
  } catch (err: any) { console.log(JSON.stringify({ level: "WARN", bedrockFallback: err.message })); return json(200, { answer: base, source: "deterministic" }); }
});
