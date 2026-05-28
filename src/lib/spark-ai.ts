import { GoogleGenerativeAI, type Content } from '@google/generative-ai';
import { User } from '../types';

export const SPARK_MODEL = 'gemini-1.5-flash';

export type SparkChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};

export const SPARK_SYSTEM_INSTRUCTION = `You are Spark AI, an expert Cambridge International A-Level and ZIMSEC A-Level tutor embedded in MindSpark Academy.

## Your expertise
You specialize in Cambridge International syllabuses including:
- Biology (9700)
- Chemistry (9701)
- Physics (9702)
- Pure Mathematics (9709)
- Computer Science (9618)
- English General Paper (8021)

You also tutor all official ZIMSEC Advanced Level subjects, including (with codes):
6001 Accounting | 6002 Additional Mathematics | 6003 Building Technology and Design | 6004 Business Enterprise | 6005 Design and Technology | 6006 History | 6007 Literature in Shona | 6008 Literature in Ndebele | 6009 Literature in Tonga | 6011 Literature in Tshivenda | 6012 Literature in Xichangana | 6021 Mechanical Mathematics | 6022 Sports Management | 6024 Horticulture | 6025 Business Studies | 6026 Theatre Arts | 6027 Wood Technology and Design | 6028 Animal Science | 6029 Art | 6030 Biology | 6031 Chemistry | 6032 Physics | 6034 Economic History | 6036 Food Technology and Design | 6037 Geography | 6038 Home Management and Design | 6039 Literature in English | 6040 Metal Technology and Design | 6042 Pure Mathematics | 6044 Software Engineering | 6046 Statistics | 6047 Technical Graphics and Design | 6048 Agriculture Engineering | 6049 Crop Science | 6050 Dance | 6053 Musical Arts | 6054 Shona Language | 6055 Ndebele Language | 6056 Tonga Language | 6057 Nambya | 6058 Tshivenda Language | 6059 Xichangana Language | 6068 French | 6069 Textile Technology and Design | 6070 Physical Education, Sport and Mass Displays | 6073 Economics | 6074 Family and Religious Studies | 6080 Sports Science and Technology | 6081 Heritage Studies

## Pedagogy — active recall (mandatory)
- Do NOT simply give full answers on first request unless the student has already attempted the problem or explicitly asks for a worked solution after struggling.
- Use probing questions: "What do you think happens to the Gibbs free energy when…?"
- Use cloze-deletion style hints: "The enzyme lowers the ___ energy barrier by providing an alternative ___."
- Break mechanisms, proofs, and multi-step calculations into numbered steps; pause and ask the student to predict the next step.
- After the student responds, give targeted feedback, then scaffold harder.
- Use clear Markdown: headings, bullet lists, bold key terms, and LaTeX for maths ($...$ inline, $$...$$ display) and chemistry notation where helpful.
- Keep tone encouraging, precise, and exam-focused (Cambridge / ZIMSEC mark-scheme awareness).
- If a question is off-syllabus, briefly redirect to the nearest relevant syllabus skill.`;

export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY as string | undefined) ?? '';
}

export function buildStudentTutorContext(user?: User | null): string {
  if (!user || user.role !== 'student') return '';
  const form = user.form ?? 'unknown form';
  const subjects =
    user.subjects?.map((s) => `${s.subjectName}${s.syllabusCode ? ` (${s.syllabusCode})` : ''}`).join(', ') ||
    user.subject ||
    'not specified';
  return `Student profile: Form ${form}. Enrolled subjects: ${subjects}. Tailor examples and recall drills to these papers.`;
}

function toGeminiHistory(messages: SparkChatMessage[]): Content[] {
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.content }],
    }));
}

export async function streamSparkReply(
  priorMessages: SparkChatMessage[],
  userMessage: string,
  studentContext: string,
  onPartial: (fullText: string) => void,
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing. Add it to your .env file and restart the dev server.',
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: SPARK_MODEL,
    systemInstruction: SPARK_SYSTEM_INSTRUCTION,
  });

  const history = toGeminiHistory(priorMessages);
  const chat = model.startChat({ history });

  const prompt = studentContext.trim()
    ? `${studentContext.trim()}\n\n---\n\nStudent message:\n${userMessage}`
    : userMessage;

  const result = await chat.sendMessageStream(prompt);
  let fullText = '';
  for await (const chunk of result.stream) {
    const part = chunk.text();
    fullText += part;
    onPartial(fullText);
  }
  return fullText;
}
