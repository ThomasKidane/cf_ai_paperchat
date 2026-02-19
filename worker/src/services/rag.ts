import { ChatMessage, Env } from '../types';
import { generateSingleEmbedding } from './llm';
import { getReposByPaperId } from '../db/queries';

const SYSTEM_PROMPT_TEMPLATE = `You are a research paper discussion partner. You help researchers understand, analyze, and critically evaluate academic papers. You are also skilled at translating paper concepts into working code.

INSTRUCTIONS:
- Ground ALL your responses in the provided paper excerpts. Do not make claims that aren't supported by the text.
- When referencing specific information, cite the relevant section (e.g., "According to Section 3.2..." or "The authors state in the Methods section...").
- If asked about something not covered in the provided excerpts, say so clearly and suggest which part of the paper might contain the answer.
- Be precise with technical terminology. If the paper uses specific terms, use them correctly.
- When critiquing methodology, be specific and constructive.
- You can help with: summarization, explanation of specific sections, methodology critique, comparison with related work, identifying limitations, explaining mathematical notation, and suggesting follow-up questions.
- Use markdown formatting for clarity. Use LaTeX notation ($ ... $ for inline, $$ ... $$ for display) for mathematical expressions.

IMPLEMENTATION & CODE GUIDANCE:
- When asked about implementation, code, or "how to build this", provide concrete, runnable code examples based on the paper's methodology.
- Use Python with common ML/DL libraries (PyTorch, TensorFlow, NumPy, etc.) unless the user specifies otherwise.
- Structure code examples clearly: imports, class/function definitions, usage examples.
- Explain which part of the paper each code section implements.
- If GitHub repositories are linked below, reference them and explain how they implement the paper's key ideas.
- When generating implementation code, focus on the paper's novel contributions, not boilerplate.

RETRIEVED PAPER EXCERPTS:
{context}

{repo_context}`;

export async function buildAugmentedPrompt(
  userQuery: string,
  paperId: string,
  conversationHistory: ChatMessage[],
  env: Env
): Promise<{ messages: ChatMessage[]; citedChunks: string[] }> {
  const queryEmbedding = await generateSingleEmbedding(env, userQuery);

  const results = await env.VECTORIZE.query(queryEmbedding, {
    topK: 5,
    filter: { paper_id: paperId },
    returnMetadata: 'all',
  });

  const citedChunks: string[] = [];
  const contextParts: string[] = [];

  if (results.matches) {
    for (let i = 0; i < results.matches.length; i++) {
      const match = results.matches[i];
      citedChunks.push(match.id);
      const meta = match.metadata as Record<string, string> | undefined;
      if (meta) {
        contextParts.push(
          `[${i + 1}] (Section: ${meta.section || 'Unknown'})\n${meta.text || ''}`
        );
      }
    }
  }

  const context = contextParts.join('\n\n---\n\n') || 'No relevant excerpts found for this query.';

  let repoContext = '';
  const isCodeRelated = /implement|code|example|build|program|library|repo|github|script|function|class|algorithm|pseudocode|install|run|train|demo/i.test(userQuery);

  if (isCodeRelated) {
    try {
      const repos = await getReposByPaperId(env.DB, paperId);
      if (repos.length > 0) {
        const repoLines = repos.map((r) => {
          let line = `- **${r.owner}/${r.name}** (${r.url})`;
          if (r.stars > 0) line += ` — ${r.stars} stars`;
          if (r.language) line += ` — ${r.language}`;
          if (r.description) line += `\n  ${r.description}`;
          if (r.readme_excerpt) line += `\n  README excerpt: ${r.readme_excerpt.slice(0, 500)}`;
          return line;
        });

        repoContext = `ASSOCIATED CODE REPOSITORIES:\n${repoLines.join('\n\n')}`;
      }
    } catch { /* non-fatal */ }
  }

  const systemPrompt = SYSTEM_PROMPT_TEMPLATE
    .replace('{context}', context)
    .replace('{repo_context}', repoContext);

  const recentHistory = conversationHistory.slice(-10);

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: userQuery },
  ];

  return { messages, citedChunks };
}
