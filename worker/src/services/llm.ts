import { ChatMessage, Env } from '../types';

export async function generateEmbeddings(env: Env, texts: string[]): Promise<number[][]> {
  const batchSize = 50;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result: any = await env.AI.run('@cf/baai/bge-base-en-v1.5', {
      text: batch,
    });
    if (result.data) {
      allEmbeddings.push(...result.data);
    }
  }

  return allEmbeddings;
}

export async function generateSingleEmbedding(env: Env, text: string): Promise<number[]> {
  const result: any = await env.AI.run('@cf/baai/bge-base-en-v1.5', {
    text: [text],
  });
  return result.data[0];
}

export async function chatCompletion(
  env: Env,
  messages: ChatMessage[],
  stream: true
): Promise<ReadableStream>;
export async function chatCompletion(
  env: Env,
  messages: ChatMessage[],
  stream: false
): Promise<string>;
export async function chatCompletion(
  env: Env,
  messages: ChatMessage[],
  stream: boolean
): Promise<ReadableStream | string> {
  const response = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
    messages: messages as any,
    stream,
    max_tokens: 2048,
  });

  if (stream) {
    return response as ReadableStream;
  }

  if (typeof response === 'object' && 'response' in (response as any)) {
    return (response as any).response as string;
  }

  return String(response);
}
