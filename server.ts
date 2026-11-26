import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json({ limit: '10mb' }));

// Server-side Gemini API Route for Legal Summaries
app.post('/api/legal-summary', async (req, res) => {
  try {
    const { title, context, type = 'Consultation Minutes', focus = 'Executive Board Briefing', metadata = {} } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Graceful fallback flag: Client synthesizes complete institutional legal brief
      return res.status(200).json({
        summary: null,
        status: 'fallback_required',
        message: 'No GEMINI_API_KEY detected in environment; using institutional legal synthesis engine.'
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const prompt = `You are a Senior Research Advocate and Partner at Petersons Angwenyi & Associates Advocates, Upper Hill, Nairobi, Kenya.
Generate an authoritative, rigorous, and exhaustive Legal Executive Briefing based on the following matter:

TITLE / SUBJECT: ${title}
TYPE: ${type}
TARGET FOCUS: ${focus}
METADATA: ${JSON.stringify(metadata, null, 2)}

SOURCE RECORD / TRANSCRIPT / DOCUMENT TEXT:
${context}

STRUCTURE YOUR LEGAL SUMMARY INTO THESE DISTINCT INSTITUTIONAL SECTIONS:
1. EXECUTIVE RATIO DECIDENDI & COMMERCIAL THESIS
   - Distill the core dispute, legal risk exposure, financial quantum, and primary recommendation for client leadership.
2. FORENSIC EVIDENTIARY MATRIX & EXPERT FINDINGS
   - Detail the primary exhibits, expert reports, technical telemetry, and chain of custody compliance (citing Section 106B of the Kenya Evidence Act Cap 80 where applicable).
3. STATUTORY & PROCEDURAL RISK ASSESSMENT
   - Detail counter-party claims, statutory limitation periods, procedural hurdles, and relevant Kenyan laws (Civil Procedure Act Cap 21, Advocates Act Cap 16, FIDIC sub-clauses, or Arbitration Act Cap 49).
4. CHAMBERS DIRECTIVES & PROCEDURAL ACTION TIMELINE
   - Concrete bullet points with recommended steps, court filings, and conservatory injunction actions.
5. ADVOCATE CERTIFICATION STATEMENT
   - Formal certification under the Advocates Act (Cap 16) by Petersons Angwenyi & Associates Advocates.

Maintain a prestigious, rigorous, formal legal tone suitable for Supreme Court / High Court advocates and corporate general counsel.`;

    let summaryText: string | undefined;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
        });
        summaryText = response.text;
        if (summaryText) break;
      } catch (err: any) {
        if (attempt === 2) throw err;
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }

    return res.json({
      summary: summaryText,
      status: 'success',
      model: 'gemini-4-hydrogen'
    });
  } catch (error: any) {
    console.error('Gemini Legal Summary API Error (routing to fallback):', error.message || error);
    return res.status(200).json({
      summary: null,
      status: 'error_fallback',
      error: error.message || 'Gemini processing failed, routing to institutional synthesis'
    });
  }
});

// Server-side Gemini API Route for Landmark Case Brief Key Takeaways
app.post('/api/case-takeaways', async (req, res) => {
  try {
    const { brief, language = 'en' } = req.body as {
      brief?: {
        id: string;
        matterName: string;
        clientCategory: string;
        forum: string;
        year: number;
        value: string;
        summary: string;
        impact: string;
      };
      language?: 'en' | 'sw';
    };

    if (!brief || !brief.matterName) {
      return res.status(400).json({
        error: 'A valid landmark case brief is required to generate Key Takeaways.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Check your key in Settings > Secrets.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetLanguageNote =
      language === 'sw'
        ? 'Write all JSON string values in formal legal Swahili (Kiswahili sanifu cha kisheria).'
        : 'Write all JSON string values in authoritative, concise Kenyan/Commonwealth legal English.';

    const prompt = `Analyze the following landmark case handled by Petersons Angwenyi & Associates Advocates (Nairobi, Kenya) and distill the key legal precedents established.

MATTER NAME: ${brief.matterName}
FORUM / COURT: ${brief.forum}
YEAR: ${brief.year}
CLIENT SECTOR: ${brief.clientCategory}
FINANCIAL EXPOSURE: ${brief.value}
FACTUAL SUMMARY: ${brief.summary}
HOLDING / JUDICIAL IMPACT: ${brief.impact}

Produce:
1. A concise one-sentence doctrinal headline summarizing the overarching precedent.
2. Between 4 and 5 concise, high-impact bullet points capturing the specific legal precedents, procedural principles, and commercial compliance rules established by this matter. Keep each bullet crisp (1-2 sentences) and anchor each bullet to a concrete Kenyan statutory provision, rule, or judicial doctrine.`;

    let rawJsonText: string | undefined;
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: `You are a Senior Appellate Counsel and Legal Researcher summarizing Kenyan superior court and international arbitral precedents for corporate boards. ${targetLanguageNote}`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'One-sentence doctrinal summary of the landmark ruling.',
                },
                takeaways: {
                  type: Type.ARRAY,
                  description: 'Concise bulleted list of 4 to 5 legal precedents established.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      precedentTitle: {
                        type: Type.STRING,
                        description: 'Short 3-6 word doctrinal heading for the bullet point.',
                      },
                      summaryBullet: {
                        type: Type.STRING,
                        description: 'Concise 1-2 sentence explanation of the precedent established.',
                      },
                      statutoryAnchor: {
                        type: Type.STRING,
                        description: 'Relevant Kenyan statute, rule, constitutional article, or convention.',
                      },
                    },
                    required: ['precedentTitle', 'summaryBullet', 'statutoryAnchor'],
                  },
                },
              },
              required: ['headline', 'takeaways'],
            },
          },
        });

        rawJsonText = response.text?.trim();
        if (rawJsonText) break;
      } catch (err) {
        lastError = err;
        if (attempt === 2) break;
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    if (!rawJsonText) {
      const msg =
        lastError instanceof Error
          ? lastError.message
          : 'Gemini failed to return a valid Key Takeaways response.';
      return res.status(502).json({ error: msg });
    }

    const parsed = JSON.parse(rawJsonText) as {
      headline: string;
      takeaways: Array<{
        precedentTitle: string;
        summaryBullet: string;
        statutoryAnchor: string;
      }>;
    };

    return res.json({
      briefId: brief.id,
      headline: parsed.headline,
      takeaways: Array.isArray(parsed.takeaways) ? parsed.takeaways : [],
      generatedAt: new Date().toISOString(),
      model: 'gemini-4-hydrogen',
    });
  } catch (error: any) {
    console.error('Gemini Case Takeaways Error:', error?.message || error);
    const statusCode =
      typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    return res.status(statusCode).json({
      error:
        error?.message ||
        'Unable to generate Key Takeaways via Gemini API at this time.',
    });
  }
});

// Server-side Gemini API Route for Structured Corporate Law Memo Outlines
app.post('/api/legal-memo-draft', async (req, res) => {
  try {
    const {
      topic,
      jurisdictionFocus = 'Kenya Superior Courts & BRS (Companies Act 2015)',
      clientContext = '',
      outlineDepth = 'standard',
      language = 'en',
    } = req.body as {
      topic?: string;
      jurisdictionFocus?: string;
      clientContext?: string;
      outlineDepth?: 'concise' | 'standard' | 'comprehensive';
      language?: 'en' | 'sw';
    };

    const cleanTopic = typeof topic === 'string' ? topic.trim() : '';
    if (!cleanTopic || cleanTopic.length < 3) {
      return res.status(400).json({
        error: 'Please provide a corporate law topic (at least 3 characters) to generate a memo outline.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Check your key in Settings > Secrets.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetLanguageNote =
      language === 'sw'
        ? 'Write all JSON string values in formal legal Swahili (Kiswahili sanifu cha kisheria).'
        : 'Write all JSON string values in authoritative, precise Kenyan and Commonwealth corporate legal English.';

    const sectionCountInstruction =
      outlineDepth === 'concise'
        ? 'Include 3 focused substantive analysis sections.'
        : outlineDepth === 'comprehensive'
          ? 'Include 5 thorough substantive analysis sections with granular statutory & governance action items.'
          : 'Include 4 structured substantive analysis sections.';

    const prompt = `Draft a structured Legal Memorandum Outline for corporate counsel at Petersons Angwenyi & Associates Advocates (Nairobi, Kenya).

CORPORATE LAW TOPIC: ${cleanTopic}
JURISDICTION / REGULATORY FOCUS: ${jurisdictionFocus}
CLIENT / TRANSACTION CONTEXT: ${clientContext.trim() || 'General corporate advisory and board compliance instruction.'}
OUTLINE DEPTH: ${outlineDepth} (${sectionCountInstruction})

Requirements:
- Ground the outline in concrete Kenyan corporate statutes and regulators where applicable (Companies Act 2015, Insolvency Act 2015, Capital Markets Act Cap 485A, Competition Act Cap 504, Data Protection Act 2019, Stamp Duty Act Cap 480, BRS, CMA, CBK, or EAC treaty instruments).
- Provide an executive memorandum title, short internal matter reference style string, issue statements (questions presented), executive legal thesis, substantive outline sections (each with analytical reasoning, statutory authorities, and action items), a commercial/regulatory risk matrix, and a concise closing recommendation.`;

    let rawJsonText: string | undefined;
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: `You are a Senior Corporate Partner at Petersons Angwenyi & Associates Advocates drafting structured legal memorandum outlines for General Counsels and Boards. ${targetLanguageNote}`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Formal legal memorandum heading.',
                },
                matterReference: {
                  type: Type.STRING,
                  description: 'Suggested memorandum subject/reference header.',
                },
                executiveThesis: {
                  type: Type.STRING,
                  description: '2-3 sentence high-level legal conclusion and commercial posture.',
                },
                issueStatements: {
                  type: Type.ARRAY,
                  description: '2 to 4 crisp legal questions presented.',
                  items: { type: Type.STRING },
                },
                sections: {
                  type: Type.ARRAY,
                  description: 'Ordered substantive outline sections.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      heading: {
                        type: Type.STRING,
                        description: 'Section heading (e.g., Statutory Framework & Director Fiduciary Exposure).',
                      },
                      legalAnalysis: {
                        type: Type.STRING,
                        description: 'Structured analytical points for this section.',
                      },
                      statutoryAuthorities: {
                        type: Type.ARRAY,
                        description: 'Applicable Kenyan/EAC statutory provisions, regulations, or leading precedents.',
                        items: { type: Type.STRING },
                      },
                      recommendedActions: {
                        type: Type.ARRAY,
                        description: 'Concrete board, registry, or transactional action steps.',
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['heading', 'legalAnalysis', 'statutoryAuthorities', 'recommendedActions'],
                  },
                },
                riskMatrix: {
                  type: Type.ARRAY,
                  description: '2 to 3 key legal or regulatory risks and mitigations.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      riskFactor: { type: Type.STRING },
                      mitigationStrategy: { type: Type.STRING },
                    },
                    required: ['riskFactor', 'mitigationStrategy'],
                  },
                },
                conclusion: {
                  type: Type.STRING,
                  description: 'Concise closing advisory directive.',
                },
              },
              required: [
                'title',
                'matterReference',
                'executiveThesis',
                'issueStatements',
                'sections',
                'riskMatrix',
                'conclusion',
              ],
            },
          },
        });

        rawJsonText = response.text?.trim();
        if (rawJsonText) break;
      } catch (err) {
        lastError = err;
        if (attempt === 2) break;
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    if (!rawJsonText) {
      const msg =
        lastError instanceof Error
          ? lastError.message
          : 'Gemini failed to return a valid Legal Memo outline.';
      return res.status(502).json({ error: msg });
    }

    const parsed = JSON.parse(rawJsonText);
    return res.json({
      ...parsed,
      topic: cleanTopic,
      jurisdictionFocus,
      generatedAt: new Date().toISOString(),
      model: 'gemini-4-hydrogen',
    });
  } catch (error: any) {
    console.error('Gemini Legal Memo Draft Error:', error?.message || error);
    const statusCode =
      typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    return res.status(statusCode).json({
      error:
        error?.message ||
        'Unable to generate structured Legal Memo outline via Gemini API at this time.',
    });
  }
});

// Server-side Gemini API Route for Periodic Corporate Legal Developments Newsletter Digest
app.post('/api/newsletter/corporate-digest', async (req, res) => {
  try {
    const {
      topics = ['corporate', 'precedents'],
      subscriberEmail = '',
      editionCycle = 'Monthly Chambers Digest',
      language = 'en',
    } = req.body as {
      topics?: string[];
      subscriberEmail?: string;
      editionCycle?: string;
      language?: 'en' | 'sw';
    };

    const selectedTopics = Array.isArray(topics) && topics.length > 0 ? topics : ['corporate'];
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Check your key in Settings > Secrets.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetLanguageNote =
      language === 'sw'
        ? 'Write all JSON string values in clear, formal legal Swahili (Kiswahili sanifu cha kisheria).'
        : 'Write all JSON string values in crisp, executive Kenyan/Commonwealth corporate legal English.';

    const topicDescriptions: Record<string, string> = {
      corporate: 'Corporate Law, Governance, Companies Act 2015 & BRS Beneficial Ownership',
      precedents: 'Kenyan Superior Court & Appellate Commercial Precedents',
      arbitration: 'Commercial Arbitration, NCIA Rules & Conservatory Relief',
      finance: 'Banking, Capital Markets (CMA/CBK), Tax eTIMS & ARO Escrows',
    };

    const resolvedAreas = selectedTopics
      .map((id) => topicDescriptions[id] || id)
      .join('; ');

    const prompt = `Prepare a concise periodic Corporate Legal Developments Newsletter Digest for subscribers of Petersons Angwenyi & Associates Advocates (Nairobi, Kenya).

SUBSCRIBER PORTFOLIO FOCUS: ${resolvedAreas}
EDITION CYCLE: ${editionCycle}
RECIPIENT TIER: ${subscriberEmail ? `Registered Corporate Counsel (${subscriberEmail})` : 'Corporate General Counsel & Executive Boards'}

Deliver:
1. An authoritative edition title and 2-sentence executive overview explaining the overarching statutory/regulatory trajectory for East African enterprises.
2. Between 3 and 4 structured corporate legal developments tailored to the selected topic areas, citing concrete Kenyan statutory frameworks (Companies Act 2015, Finance/Tax Procedures, KDPA 2019, Competition Act, NCIA Rules, or CBK/CMA/BRS directives), summarizing the legal shift and giving a practical boardroom compliance takeaway.`;

    let rawJsonText: string | undefined;
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction: `You lead the Chambers Knowledge Management Desk preparing periodic corporate legal intelligence digests for institutional subscribers. ${targetLanguageNote}`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                editionLabel: {
                  type: Type.STRING,
                  description: 'Periodic digest edition title and focus.',
                },
                executiveSummary: {
                  type: Type.STRING,
                  description: 'Concise 2-sentence overview of corporate legal developments.',
                },
                developments: {
                  type: Type.ARRAY,
                  description: '3 to 4 structured corporate legal development briefings.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      topicArea: { type: Type.STRING },
                      headline: { type: Type.STRING },
                      statutoryReference: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      practicalTakeaway: { type: Type.STRING },
                    },
                    required: [
                      'topicArea',
                      'headline',
                      'statutoryReference',
                      'summary',
                      'practicalTakeaway',
                    ],
                  },
                },
              },
              required: ['editionLabel', 'executiveSummary', 'developments'],
            },
          },
        });

        rawJsonText = response.text?.trim();
        if (rawJsonText) break;
      } catch (err) {
        lastError = err;
        if (attempt === 2) break;
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    if (!rawJsonText) {
      const msg =
        lastError instanceof Error
          ? lastError.message
          : 'Gemini failed to return a valid Corporate Legal Digest.';
      return res.status(502).json({ error: msg });
    }

    const parsed = JSON.parse(rawJsonText);
    return res.json({
      ...parsed,
      topics: selectedTopics,
      generatedAt: new Date().toISOString(),
      model: 'gemini-4-hydrogen',
    });
  } catch (error: any) {
    console.error('Gemini Newsletter Digest Error:', error?.message || error);
    const statusCode =
      typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    return res.status(statusCode).json({
      error:
        error?.message ||
        'Unable to synthesize corporate legal digest via Gemini API at this time.',
    });
  }
});

// Meeting Alert Dispatch Route (Simulated SMS / Email / Webhook Gateway)
app.post('/api/meeting-alerts/dispatch', (req, res) => {
  const { consultationId, clientPhone, clientEmail, alertType, scheduledTime, title } = req.body;
  const dispatchRef = `PAA-ALERT-${Date.now().toString(36).toUpperCase()}`;
  
  return res.json({
    success: true,
    dispatchRef,
    timestamp: new Date().toISOString(),
    channel: alertType || 'SMS & Email',
    recipient: clientPhone || clientEmail || 'In-House Counsel',
    message: `Chambers Alert dispatched for "${title}" scheduled at ${scheduledTime}.`
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const portArgIndex = process.argv.indexOf('--port');
  const portArg = portArgIndex !== -1 ? Number(process.argv[portArgIndex + 1]) : undefined;
  const port = Number(process.env.PORT) || portArg || 3000;

  const hostArgIndex = process.argv.indexOf('--host');
  const hostArg = hostArgIndex !== -1 ? process.argv[hostArgIndex + 1] : undefined;
  const host = process.env.HOST || hostArg || '0.0.0.0';

  if (!isProd) {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true'
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(port, host, () => {
    console.log(`Petersons Angwenyi & Associates server listening on http://${host}:${port}`);
  });
}

startServer();
