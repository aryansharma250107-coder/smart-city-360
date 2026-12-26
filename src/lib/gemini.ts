import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface ComplaintTriageResult {
  category: string;
  department: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
  reasoning: string;
  duplicateWarnings: string[];
}

export async function analyzeComplaintWithGemini(input: {
  title: string;
  description: string;
  ward: string;
  categories: string[];
  departments: string[];
  existingTitles: { trackingId: string; title: string; ward: string }[];
}): Promise<ComplaintTriageResult> {
  const ai = getGeminiClient();

  const recentContext = input.existingTitles
    .slice(0, 20)
    .map((c) => `- ${c.trackingId} (${c.ward}): ${c.title}`)
    .join('\n');

  const prompt = [
    `Analyze this municipal citizen complaint and return structured triage guidance.`,
    `Title: ${input.title}`,
    `Description: ${input.description}`,
    `Ward: ${input.ward}`,
    `Available categories: ${input.categories.join(', ')}`,
    `Available departments: ${input.departments.join(', ')}`,
    `Recent active complaints for potential duplicate check:\n${recentContext || 'None'}`,
    `Provide explainable human-in-the-loop reasoning. Never claim final authority.`,
  ].join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are SmartCity360 triage assistant. Recommend the single best category and department from the supplied lists, suggest a priority (low, medium, high, or critical), summarize the issue in one concise sentence, explain your reasoning clearly, and list any potentially duplicate tracking IDs.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          department: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          summary: { type: 'string' },
          reasoning: { type: 'string' },
          duplicateWarnings: { type: 'array', items: { type: 'string' } },
        },
        required: ['category', 'department', 'priority', 'summary', 'reasoning', 'duplicateWarnings'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty triage response.');
  }
  return JSON.parse(text) as ComplaintTriageResult;
}

export async function chatWithCityAssistant(input: {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  cityContext: string;
  language?: 'en' | 'hi' | 'gu';
}): Promise<string> {
  const ai = getGeminiClient();

  const langLabel =
    input.language === 'gu'
      ? 'Gujarati (ગુજરાતી script)'
      : input.language === 'hi'
        ? 'Hindi (हिन्दी Devanagari script)'
        : 'English';

  const historyText = input.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'Citizen' : 'SmartCity360 Assistant'}: ${h.text}`)
    .join('\n');

  const prompt = [
    historyText ? `Conversation history:\n${historyText}` : '',
    `Current live municipal database summary:\n${input.cityContext}`,
    `Preferred reply language: ${langLabel}`,
    `User question: ${input.message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: `You are the SmartCity360 Multilingual Municipal Governance & Citizen Service Assistant. Always respond naturally and accurately in ${langLabel} (even if the user writes briefly in another script, honor the preferred reply language unless the user explicitly requests a different language inside the message). Answer clearly and concisely using only verified city context provided. For emergency life-safety situations, remind users that SmartCity360 is a civic portal and they should contact official local emergency services immediately. Never invent personal records or fake official promises. Keep decisions clearly advisory under authorized human control.`,
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return text;
}

export async function generateManagementReport(input: {
  role: string;
  focusArea: string;
  metricsSummary: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Prepare a concise executive municipal briefing for the ${input.role} focusing on: ${input.focusArea}.\n\nVerified database snapshot:\n${input.metricsSummary}\n\nStructure with: 1) Executive Summary, 2) Key Operational Signals, 3) Priority Recommendations (advisory for human review), 4) 30-Day Governance Focus. Use clean markdown headings and plain professional prose.`,
    system_instruction:
      'You are a senior municipal policy analyst assisting SmartCity360 executives. Ground every number strictly in the supplied snapshot. Clearly state that recommendations are advisory and require authorized official approval.',
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty report.');
  }
  return text;
}

export interface PredictiveAnalyticsResult {
  overallRiskLevel: 'low' | 'moderate' | 'elevated' | 'high';
  headline: string;
  predictedHotspots: {
    ward: string;
    category: string;
    riskScore: number;
    expectedVolumeChange: string;
    reasoning: string;
  }[];
  slaRisks: {
    department: string;
    riskSummary: string;
    recommendedAction: string;
  }[];
  resourceRecommendations: string[];
  disclaimer: string;
}

export async function generatePredictiveAnalytics(input: {
  metricsSummary: string;
  horizonDays: number;
  language?: 'en' | 'hi' | 'gu';
}): Promise<PredictiveAnalyticsResult> {
  const ai = getGeminiClient();
  const langLabel =
    input.language === 'gu'
      ? 'Gujarati (ગુજરાતી script)'
      : input.language === 'hi'
        ? 'Hindi (हिन्दी Devanagari script)'
        : 'English';

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Generate a ${input.horizonDays}-day predictive complaint and municipal load forecast strictly grounded in this live SmartCity360 database snapshot:\n\n${input.metricsSummary}\n\nPreferred output language: ${langLabel}. Keep department and ward IDs readable while writing headline, category, expectedVolumeChange, reasoning, riskSummary, recommendedAction, resourceRecommendations, and disclaimer naturally in ${langLabel}.\n\nIdentify up to 4 likely ward hotspots, up to 3 department SLA risk areas, and up to 4 practical advisory resource allocation steps.`,
    system_instruction: `You are the SmartCity360 Predictive Municipal Analytics engine. Respond in ${langLabel}. Base every hotspot, score (0-100), and recommendation strictly on the supplied database snapshot. Never invent incidents. State clearly in disclaimer that forecasts are advisory estimates for municipal planner review.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          overallRiskLevel: { type: 'string', enum: ['low', 'moderate', 'elevated', 'high'] },
          headline: { type: 'string' },
          predictedHotspots: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ward: { type: 'string' },
                category: { type: 'string' },
                riskScore: { type: 'number' },
                expectedVolumeChange: { type: 'string' },
                reasoning: { type: 'string' },
              },
              required: ['ward', 'category', 'riskScore', 'expectedVolumeChange', 'reasoning'],
            },
          },
          slaRisks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                department: { type: 'string' },
                riskSummary: { type: 'string' },
                recommendedAction: { type: 'string' },
              },
              required: ['department', 'riskSummary', 'recommendedAction'],
            },
          },
          resourceRecommendations: {
            type: 'array',
            items: { type: 'string' },
          },
          disclaimer: { type: 'string' },
        },
        required: [
          'overallRiskLevel',
          'headline',
          'predictedHotspots',
          'slaRisks',
          'resourceRecommendations',
          'disclaimer',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty predictive forecast.');
  }
  return JSON.parse(text) as PredictiveAnalyticsResult;
}

export interface ImageComplaintAnalysisResult {
  detectedIssue: string;
  category: string;
  department: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  suggestedTitle: string;
  summary: string;
  safetyRisk: string;
  recommendedAction: string;
  reasoning: string;
  duplicateWarnings: string[];
}

export async function analyzeImageComplaintWithGemini(input: {
  imageDataUrl: string;
  note?: string;
  ward: string;
  categories: string[];
  departments: string[];
  existingTitles: { trackingId: string; title: string; ward: string }[];
}): Promise<ImageComplaintAnalysisResult> {
  const ai = getGeminiClient();

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(input.imageDataUrl.trim());
  if (!match) {
    throw new Error('Invalid image format. Upload a PNG, JPEG, or WebP image.');
  }
  const mimeType = match[1];
  const base64Data = match[2];

  const recentContext = input.existingTitles
    .slice(0, 16)
    .map((c) => `- ${c.trackingId} (${c.ward}): ${c.title}`)
    .join('\n');

  const prompt = [
    `Inspect this civic issue photograph from ${input.ward} and produce structured complaint intake recommendations.`,
    input.note ? `Citizen note: ${input.note}` : 'No extra text note provided.',
    `Available categories: ${input.categories.join(', ')}`,
    `Available departments: ${input.departments.join(', ')}`,
    `Recent active complaints for potential duplicate check:\n${recentContext || 'None'}`,
    `Be realistic and honest: if the image is unclear or not a civic issue, state that clearly in detectedIssue and reasoning. Keep all guidance advisory for human officer review.`,
  ].join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: base64Data,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    system_instruction:
      'You are the SmartCity360 Multimodal Civic Vision Intake Assistant. Analyze uploaded street/utility/sanitation photos accurately, pick the best matching category and department from the supplied lists, suggest a concise ticket title and priority (low/medium/high/critical), identify safety risks, recommend field action, and flag possible duplicate tracking IDs.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          detectedIssue: { type: 'string' },
          category: { type: 'string' },
          department: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          suggestedTitle: { type: 'string' },
          summary: { type: 'string' },
          safetyRisk: { type: 'string' },
          recommendedAction: { type: 'string' },
          reasoning: { type: 'string' },
          duplicateWarnings: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'detectedIssue',
          'category',
          'department',
          'priority',
          'suggestedTitle',
          'summary',
          'safetyRisk',
          'recommendedAction',
          'reasoning',
          'duplicateWarnings',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty image analysis response.');
  }
  return JSON.parse(text) as ImageComplaintAnalysisResult;
}

export interface SmartRecommendationsResult {
  headline: string;
  recommendations: {
    title: string;
    serviceType: string;
    moduleTarget: string;
    reason: string;
    actionLabel: string;
  }[];
  environmentalTip: string;
}

export async function getSmartServiceRecommendations(input: {
  ward: string;
  citizenGoal: string;
  language?: 'en' | 'hi' | 'gu';
  contextSummary: string;
}): Promise<SmartRecommendationsResult> {
  const ai = getGeminiClient();

  const langLabel =
    input.language === 'gu'
      ? 'Gujarati (ગુજરાતી script)'
      : input.language === 'hi'
        ? 'Hindi (हिन्दी Devanagari script)'
        : 'English';

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Ward: ${input.ward}\nCitizen interest / goal: ${input.citizenGoal}\nPreferred output language: ${langLabel}\n\nVerified live city context:\n${input.contextSummary}\n\nReturn 3 to 4 tailored municipal service recommendations using only these valid moduleTarget IDs: complaints, service_center, schemes, facilities, parking, environment, qr_codes, document_vault, engagement, transparency.`,
    system_instruction: `You are SmartCity360's Smart Service Recommendation Engine. Reply in ${langLabel}. Ground recommendations in the provided municipal context and guide citizens to the most relevant portal module. Keep advice helpful, concrete, and clearly advisory.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                serviceType: { type: 'string' },
                moduleTarget: { type: 'string' },
                reason: { type: 'string' },
                actionLabel: { type: 'string' },
              },
              required: ['title', 'serviceType', 'moduleTarget', 'reason', 'actionLabel'],
            },
          },
          environmentalTip: { type: 'string' },
        },
        required: ['headline', 'recommendations', 'environmentalTip'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned empty recommendations.');
  }
  return JSON.parse(text) as SmartRecommendationsResult;
}


