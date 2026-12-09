
import { Handler } from '@netlify/functions';
import { GoogleGenAI, Type } from '@google/genai';

const MODEL = 'gemini-3.5-flash-lite';

const jsonResponse = (statusCode: number, data: unknown) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  },
  body: JSON.stringify(data),
});

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error('GEMINI_API_KEY is missing.');
    return jsonResponse(500, {
      error: 'AI service is not configured.',
      code: 'MISSING_API_KEY',
    });
  }

  let body: any;

  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, {
      error: 'Invalid JSON request body.',
    });
  }

  const mode = body.mode || 'suppliers';

  if (!['suggestions', 'suppliers'].includes(mode)) {
    return jsonResponse(400, {
      error: 'Invalid search mode.',
    });
  }

  const {
    query = '',
    vehicle,
    locationLabel,
    coords,
    previousVendors = [],
  } = body;

  if (!vehicle?.make || !vehicle?.model) {
    return jsonResponse(400, {
      error: 'Selected vehicle make and model are required.',
    });
  }

  if (typeof query !== 'string' || query.length > 300) {
    return jsonResponse(400, {
      error: 'Search query must be a string of no more than 300 characters.',
    });
  }

  if (!Array.isArray(previousVendors) ||
    !previousVendors.every((v: unknown) => typeof v === 'string')) {
    return jsonResponse(400, {
      error: 'Invalid previous supplier list.',
    });
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    // MODE A: Vehicle-specific autocomplete.
    // No Google Search grounding: Flash-Lite is used for lightweight
    // suggestions based on the supplied vehicle information.

    if (mode === 'suggestions') {
      if (query.trim().length < 3) {
        return jsonResponse(200, { suggestions: [] });
      }

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `
You are an automotive parts identification assistant.

Vehicle:
${vehicle.year || 'Unknown year'} ${vehicle.make} ${vehicle.model}
Engine/trim: ${vehicle.engineOrTrim || 'Standard'}

User search: "${query}"

Return up to 7 relevant automotive part suggestions.
Use vehicle-specific terminology where possible.
Never invent OEM part numbers.
If an exact part number cannot be established, leave partNumber empty.
`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    partNumber: { type: Type.STRING },
                    category: { type: Type.STRING },
                  },
                  required: ['label', 'category'],
                },
              },
            },
            required: ['suggestions'],
          },
        },
      });

      const parsed = JSON.parse(
        response.text || '{"suggestions":[]}'
      );

      return jsonResponse(200, {
        suggestions: (parsed.suggestions || []).slice(0, 7),
      });
    }

    // MODE B: Part identification.
    // Flash-Lite does not perform live Google Search grounding.
    // Supplier information must therefore come from a verified
    // supplier database or a separate search integration.

    const locationContext = coords
      ? `GPS: ${coords.lat}, ${coords.lng}. Area: ${locationLabel || 'Local'}`
      : `Location: ${locationLabel || 'Gqeberha, South Africa'}`;

    const prompt = `
You are an automotive parts identification specialist.

Identify suitable automotive parts based on:

Part query: "${query}"

Vehicle:
${vehicle.year || 'Unknown year'} ${vehicle.make} ${vehicle.model}
Engine/trim: ${vehicle.engineOrTrim || 'Standard'}

Location: ${locationContext}

Instructions:
1. Identify relevant OEM and aftermarket part types.
2. Explain specifications and compatibility considerations.
3. Never invent OEM part numbers.
4. If an exact part number cannot be verified, return an empty string.
5. Provide safe storage and handling guidelines.
6. Do not invent supplier names, phone numbers, addresses,
   prices, stock availability or distances.
7. Supplier discovery is handled separately by AutoVault.
`;

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            parts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  partNumber: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  category: { type: Type.STRING },
                  visualType: {
                    type: Type.STRING,
                    description:
                      'One of: brake, filter, ignition, battery, suspension, fluid, general',
                  },
                  storageGuide: { type: Type.STRING },
                  supplierOptions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        storeName: { type: Type.STRING },
                        branch: { type: Type.STRING },
                        address: { type: Type.STRING },
                        phone: { type: Type.STRING },
                        website: { type: Type.STRING },
                        estimatedPrice: { type: Type.STRING },
                        numericPrice: { type: Type.NUMBER },
                        estimatedDistanceKm: { type: Type.NUMBER },
                        availability: { type: Type.STRING },
                      },
                      required: [
                        'storeName',
                        'address',
                        'phone',
                        'estimatedPrice',
                        'numericPrice',
                        'estimatedDistanceKm',
                      ],
                    },
                  },
                },
                required: [
                  'name',
                  'partNumber',
                  'category',
                  'storageGuide',
                  'supplierOptions',
                ],
              },
            },
          },
          required: ['parts'],
        },
      },
    });

    const parsed = JSON.parse(
      response.text || '{"parts":[]}'
    );

    const normalizedPrev = previousVendors.map(
      (v: string) => v.toLowerCase().trim()
    );

    const enrichedParts = (parsed.parts || []).map((part: any) => {
      const options = (part.supplierOptions || []).map((opt: any) => {
        const storeLower = (opt.storeName || '').toLowerCase();

        const isPreviousSupplier = normalizedPrev.some(
          (prev: string) =>
            prev &&
            storeLower &&
            (storeLower.includes(prev) || prev.includes(storeLower))
        );

        return {
          ...opt,
          isPreviousSupplier,
        };
      });

      options.sort((a: any, b: any) => {
        if (a.isPreviousSupplier !== b.isPreviousSupplier) {
          return a.isPreviousSupplier ? -1 : 1;
        }

        return (
          (a.estimatedDistanceKm ?? 999) -
          (b.estimatedDistanceKm ?? 999)
        );
      });

      return {
        ...part,
        supplierOptions: options,
      };
    });

    return jsonResponse(200, {
      parts: enrichedParts,
      supplierSearch: {
        status: 'not_performed',
        message:
          'Live supplier discovery is not connected. Part identification is complete, but supplier prices and availability require a verified supplier search.',
      },
    });

  } catch (error: any) {
    console.error('AutoVault search-parts error:', {
      status: error?.status,
      code: error?.code,
      message: error?.message,
    });

    const status = Number(error?.status || error?.code);

    const isQuotaError =
      status === 429 ||
      error?.message?.includes('RESOURCE_EXHAUSTED');

    const isPermissionError =
      status === 403 ||
      error?.message?.includes('PERMISSION_DENIED');

    if (isQuotaError) {
      return jsonResponse(429, {
        error: 'Gemini quota exhausted. Please try again after quota reset.',
        code: 'AI_QUOTA_EXCEEDED',
      });
    }

    if (isPermissionError) {
      return jsonResponse(403, {
        error: 'Gemini API access is restricted. Check your API key permissions.',
        code: 'AI_PERMISSION_DENIED',
      });
    }

    return jsonResponse(500, {
      error: 'Unable to complete automotive parts identification.',
      code: 'AI_SEARCH_ERROR',
    });
  }
};
