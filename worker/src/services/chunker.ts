interface TextChunk {
  text: string;
  section: string;
  chunkIndex: number;
}

const SECTION_HEADERS = [
  'abstract',
  'introduction',
  'background',
  'related work',
  'preliminary',
  'preliminaries',
  'method',
  'methods',
  'methodology',
  'approach',
  'model',
  'architecture',
  'framework',
  'experiment',
  'experiments',
  'experimental setup',
  'evaluation',
  'results',
  'analysis',
  'discussion',
  'ablation',
  'ablation study',
  'conclusion',
  'conclusions',
  'future work',
  'limitations',
  'acknowledgements',
  'acknowledgments',
  'references',
  'appendix',
];

function detectSection(line: string): string | null {
  const cleaned = line
    .replace(/^[\d.]+\s*/, '')
    .replace(/[:#*_]/g, '')
    .trim()
    .toLowerCase();
  for (const header of SECTION_HEADERS) {
    if (cleaned === header || cleaned.startsWith(header + ' ') || cleaned.startsWith(header + ':')) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
  }
  return null;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.split(/\s+/).length * 1.3);
}

function splitIntoOverlappingChunks(
  text: string,
  section: string,
  maxTokens: number = 1000,
  overlapTokens: number = 200
): TextChunk[] {
  const words = text.split(/\s+/);
  const maxWords = Math.floor(maxTokens / 1.3);
  const overlapWords = Math.floor(overlapTokens / 1.3);
  const chunks: TextChunk[] = [];

  let start = 0;
  let chunkIdx = 0;

  while (start < words.length) {
    const end = Math.min(start + maxWords, words.length);
    const chunkText = words.slice(start, end).join(' ');
    chunks.push({
      text: `[${section}]\n${chunkText}`,
      section,
      chunkIndex: chunkIdx++,
    });
    if (end >= words.length) break;
    start = end - overlapWords;
  }

  return chunks;
}

export function chunkText(fullText: string): TextChunk[] {
  const lines = fullText.split('\n');
  const sections: { title: string; lines: string[] }[] = [];
  let currentSection = 'Preamble';
  let currentLines: string[] = [];

  for (const line of lines) {
    const detected = detectSection(line.trim());
    if (detected) {
      if (currentLines.length > 0) {
        sections.push({ title: currentSection, lines: currentLines });
      }
      currentSection = detected;
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  if (currentLines.length > 0) {
    sections.push({ title: currentSection, lines: currentLines });
  }

  const allChunks: TextChunk[] = [];
  let globalChunkIndex = 0;

  for (const section of sections) {
    const sectionText = section.lines.join('\n').trim();
    if (!sectionText) continue;

    if (section.title.toLowerCase() === 'references') continue;

    const tokens = estimateTokens(sectionText);

    if (tokens <= 1500) {
      allChunks.push({
        text: `[${section.title}]\n${sectionText}`,
        section: section.title,
        chunkIndex: globalChunkIndex++,
      });
    } else {
      const subChunks = splitIntoOverlappingChunks(sectionText, section.title);
      for (const chunk of subChunks) {
        allChunks.push({
          ...chunk,
          chunkIndex: globalChunkIndex++,
        });
      }
    }
  }

  return allChunks;
}
