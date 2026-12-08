import express from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
const httpServer = http.createServer(app);
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.resolve(process.cwd(), 'public')));

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;
if (apiKey) {
  try {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.warn('Gemini client init warning:', err);
  }
}

// Fallback procedural trail generator if no Gemini key or upon API failure
function generateProceduralTrail(
  prompt: string,
  style?: string,
  difficulty?: string,
  curvature?: number
) {
  const p = (prompt || '').toLowerCase();
  const slug = `ai-trail-${Date.now().toString(36)}`;

  let level = 'Blue / Flow Trail';
  let difficultyClass = 'text-blue-500';
  let twist = typeof curvature === 'number' && curvature > 0 ? curvature : 1.0;

  // Determine difficulty
  if (p.includes('pro') || p.includes('rampage') || p.includes('double black') || difficulty === 'pro' || p.includes('extreme')) {
    level = 'Double Black / Pro Freeride';
    difficultyClass = 'text-red-500';
    twist = 0.85;
  } else if (p.includes('black') || p.includes('jump') || p.includes('hard') || p.includes('gap') || difficulty === 'black') {
    level = 'Black / Jump Line';
    difficultyClass = 'text-amber-500';
    twist = 0.9;
  } else if (p.includes('easy') || p.includes('green') || p.includes('beginner') || p.includes('mellow') || difficulty === 'green') {
    level = 'Green / Scenic Flow';
    difficultyClass = 'text-emerald-500';
    twist = 1.2;
  }

  // Feature bank based on prompt keywords
  const isJumps = p.includes('jump') || p.includes('kicker') || p.includes('air') || style === 'jumps';
  const isTech = p.includes('tech') || p.includes('rock') || p.includes('steep') || style === 'tech';
  const isDrops = p.includes('drop') || p.includes('cliff') || p.includes('rampage');
  const isBridges = p.includes('bridge') || p.includes('wood') || p.includes('stream');

  const sec1Features = isDrops
    ? ['drop', 'kicker', 'stepdown', 'flow']
    : isJumps
    ? ['kicker', 'tabletop', 'kicker', 'gap']
    : isTech
    ? ['rocks', 'drop', 'stepdown', 'flow']
    : ['flow', 'tabletop', 'bridge', 'flow'];

  const sec2Features = isDrops
    ? [p.includes('cliff') ? 'drop' : 'gap', 'kicker', 'drop', 'stepdown']
    : isJumps
    ? ['gap', 'stepup', 'kicker', 'tabletop']
    : isTech
    ? ['rocks', 'stepdown', 'rocks', 'drop']
    : isBridges
    ? ['bridge', 'flow', 'tabletop', 'bridge']
    : ['tabletop', 'flow', 'kicker', 'bridge'];

  const sec3Features = isJumps
    ? ['kicker', 'gap', 'stepup', 'kicker']
    : isDrops
    ? ['drop', 'stepdown', 'gap', 'kicker']
    : isTech
    ? ['stepdown', 'rocks', 'drop', 'rocks']
    : ['flow', 'kicker', 'tabletop', 'stepdown'];

  const sec4Features = isJumps
    ? ['tabletop', 'kicker', 'gap', 'flow']
    : isDrops
    ? ['stepdown', 'drop', 'tabletop', 'flow']
    : ['bridge', 'flow', 'tabletop', 'flow'];

  // Generate evocative title from prompt
  const titleWords = prompt.trim().split(/\s+/).slice(0, 4).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const trailName = titleWords.length > 2 ? `${titleWords} Line` : 'Custom Alpine Sender';

  return {
    id: slug,
    name: trailName,
    level,
    difficultyClass,
    twist,
    description: `A custom-sculpted line tailored for ${prompt ? `"${prompt}"` : 'alpine freeride'}.`,
    sections: [
      { name: 'Upper Descent', features: sec1Features },
      { name: 'Mid Mountain Rhythm', features: sec2Features },
      { name: 'Technical Crux', features: sec3Features },
      { name: 'Finish Sender', features: sec4Features },
    ],
  };
}

// API endpoint for AI trail generation
app.post('/api/generate-trail', async (req, res) => {
  try {
    const { prompt, style, difficulty, curvature, airtimeFocus } = req.body || {};
    const userPrompt = String(prompt || 'Exciting mountain bike trail with great flow and jumps').trim();

    if (!aiClient) {
      console.log('No Gemini API key present, using procedural generator');
      const customTrail = generateProceduralTrail(userPrompt, style, difficulty, curvature);
      return res.json({ success: true, trail: customTrail, provider: 'procedural' });
    }

    // Call Gemini 3.8 Flash with structured JSON schema
    const systemInstruction = `You are a legendary mountain bike trail builder (like Highland Mountain Bike Park or Red Bull Rampage trail crew).
Given a rider's description, generate a complete 3D downhill mountain bike trail course.

Valid trail features allowed in sections:
- "flow" (smooth bermed trail)
- "tabletop" (jump with flat top and smooth landing)
- "kicker" (steep jump with big vertical pop)
- "gap" (jump with gap void to clear)
- "drop" (cliff/wooden drop)
- "stepdown" (downhill stepdown table)
- "stepup" (jump up to elevated deck)
- "rocks" (technical rock garden)
- "bridge" (elevated wooden stunt bridge)

Valid difficulty levels:
- "Green / Scenic Flow" (difficultyClass: "text-emerald-500", twist: 1.1 - 1.3)
- "Blue / Flow Trail" (difficultyClass: "text-blue-500", twist: 1.0)
- "Black / Jump Line" (difficultyClass: "text-amber-500", twist: 0.85 - 0.95)
- "Double Black / Pro Freeride" (difficultyClass: "text-red-500", twist: 0.75 - 0.88)

Output exactly 4 sections in order from top of mountain to base. Each section must contain exactly 4 to 5 features from the valid features list.`;

    const userMessage = `Create an epic custom trail based on this request: "${userPrompt}"
Style preference: ${style || 'balanced'}
Difficulty preference: ${difficulty || 'auto'}
Curvature multiplier: ${curvature || 1.0}
Airtime preference: ${airtimeFocus || 'high'}`;

    const generatePromise = aiClient.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: userMessage,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: {
              type: Type.STRING,
              description: 'Catchy, authentic downhill MTB trail name (e.g., "Thunder Dragon", "A-Line Sender", "Granite Chute")',
            },
            level: {
              type: Type.STRING,
              description: 'e.g. "Double Black / Pro Freeride", "Black / Jump Line", "Blue / Flow Trail", or "Green / Scenic Flow"',
            },
            difficultyClass: {
              type: Type.STRING,
              description: 'Tailwind color class: "text-red-500", "text-amber-500", "text-blue-500", or "text-emerald-500"',
            },
            twist: {
              type: Type.NUMBER,
              description: 'Trail curvature multiplier between 0.7 (straight/fast) and 1.3 (winding berms)',
            },
            description: {
              type: Type.STRING,
              description: '1-2 sentence immersive description of what riding this trail feels like.',
            },
            sections: {
              type: Type.ARRAY,
              description: 'Exactly 4 trail sections from mountain peak to base finish.',
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: 'Section name (e.g. "Cat\'s Paw Roll-in", "Highland Rhythm", "Rock Garden Chunder", "HTC Final Sender")',
                  },
                  features: {
                    type: Type.ARRAY,
                    description: 'Array of 4-5 features from: flow, tabletop, kicker, gap, drop, stepdown, stepup, rocks, bridge',
                    items: {
                      type: Type.STRING,
                    },
                  },
                },
                required: ['name', 'features'],
              },
            },
          },
          required: ['name', 'level', 'difficultyClass', 'twist', 'description', 'sections'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI Generation timed out, falling back to procedural engine')), 5000)
    );

    const response = await Promise.race([generatePromise, timeoutPromise]);

    const parsed = JSON.parse(response.text || '{}');
    const slug = `ai-${Date.now().toString(36)}`;

    // Validate feature strings against allowed vocabulary
    const validFeatures = new Set(['flow', 'tabletop', 'kicker', 'gap', 'drop', 'stepdown', 'stepup', 'rocks', 'bridge']);
    const sanitizedSections = (parsed.sections || []).map((sec: any, idx: number) => ({
      name: sec.name || `Section ${idx + 1}`,
      features: (sec.features || ['flow', 'tabletop', 'kicker', 'flow']).map((f: string) => {
        const clean = String(f).toLowerCase().trim();
        return validFeatures.has(clean) ? clean : 'flow';
      }),
    }));

    if (sanitizedSections.length < 4) {
      while (sanitizedSections.length < 4) {
        sanitizedSections.push({
          name: `Section ${sanitizedSections.length + 1}`,
          features: ['flow', 'tabletop', 'kicker', 'stepdown'],
        });
      }
    }

    const trail = {
      id: slug,
      name: parsed.name || 'AI Master Line',
      level: parsed.level || 'Black / Jump Line',
      difficultyClass: parsed.difficultyClass || 'text-amber-500',
      twist: typeof parsed.twist === 'number' && parsed.twist >= 0.6 && parsed.twist <= 1.5 ? parsed.twist : 1.0,
      description: parsed.description || 'Custom AI crafted trail.',
      sections: sanitizedSections.slice(0, 4),
    };

    return res.json({ success: true, trail, provider: 'gemini' });
  } catch (error: any) {
    console.error('AI Trail generation error:', error);
    // Fall back smoothly to procedural generation
    const fallback = generateProceduralTrail(req.body?.prompt || 'Custom Alpine Descent');
    return res.json({ success: true, trail: fallback, provider: 'procedural-fallback', error: error?.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : { server: httpServer },
        watch: isHmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Terrain Rider dev server running at http://localhost:${PORT}`);
  });
}

startServer();
