import express from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();  // Reads your .env file

const app = express();
app.use(express.json());  // Allow the server to read JSON request bodies

// Initialize Gemini with the key — this only runs on the server, never in the browser
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

// ─── Route 1: General text generation (used by Spark AI Tutor) ───────────────
app.post('/api/generate', async (req, res) => {
  const { prompt, systemInstruction } = req.body as {
    prompt: string;
    systemInstruction?: string;
  };

  if (!prompt) {
    return res.status(400).json({ error: 'A prompt is required.' });
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      systemInstruction: systemInstruction,
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error('Gemini error:', err.message);
    res.status(500).json({ error: 'AI generation failed.' });
  }
});

// ─── Route 2: PDF analysis (used by Textbook Tab) ────────────────────────────
app.post('/api/generate-pdf', async (req, res) => {
  const { base64, mimeType } = req.body as {
    base64: string;
    mimeType: string;
  };

  if (!base64) {
    return res.status(400).json({ error: 'PDF data is required.' });
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [
        {
          inlineData: { mimeType, data: base64 },
        },
        {
          text: `You are an expert A-Level revision assistant.
          Analyse this textbook chapter and produce:
          1. A concise chapter summary (max 200 words)
          2. The 5 most important concepts a student must know for their exam
          3. 3 likely exam questions based on the content
          4. Key definitions in a bullet list
          Format everything in clear Markdown with headings.`,
        },
      ],
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error('PDF analysis error:', err.message);
    res.status(500).json({ error: 'PDF analysis failed.' });
  }
});

// ─── Route 3: Handwriting OCR (used by OCR Tab) ──────────────────────────────
app.post('/api/ocr', async (req, res) => {
  const { imageB64, mimeType } = req.body as {
    imageB64: string;
    mimeType: string;
  };

  if (!imageB64) {
    return res.status(400).json({ error: 'Image data is required.' });
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [
        {
          inlineData: { mimeType: mimeType || 'image/jpeg', data: imageB64 },
        },
        {
          text: `Transcribe all handwritten text from this student's notes image.
          Rules:
          - Correct obvious spelling errors
          - Format all mathematical equations using LaTeX notation (wrap in $ for inline, $$ for display)
          - Preserve the original structure: headings, bullet points, numbered lists
          - Mark anything illegible as [illegible]
          Output only the transcribed content, no explanations.`,
        },
      ],
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error('OCR error:', err.message);
    res.status(500).json({ error: 'OCR processing failed.' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ MindSpark API server running on port ${PORT}`);
});