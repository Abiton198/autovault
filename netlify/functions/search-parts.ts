import { Handler } from '@netlify/functions';
import { GoogleGenAI, Type } from '@google/genai';


const model = 'gemini-3.5-flash-lite'

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  if (!process.env.GEMINI_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Server missing GEMINI_API_KEY environment variable.' }),
    };
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  try {
    const body = JSON.parse(event.body || '{}');
    const mode: 'suggestions' | 'suppliers' = body.mode || 'suppliers';
    const {
      query = '',
      vehicle,
      locationLabel,
      coords,
      previousVendors = [],
    } = body;

    if (!vehicle?.make || !vehicle?.model) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Selected vehicle make and model are required.' }),
      };
    }

    // MODE A: Google-Search-style live autocomplete suggestions for the selected vehicle
    if (mode === 'suggestions') {
      const response = await ai.models.generateContent({
        model: model,
        contents: `Act like Google Search autocomplete for automotive parts.
Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.engineOrTrim || 'Standard'})
User typing: "${query}"

Use Google Search to return up to 7 realistic, vehicle-specific part names, assemblies, or OEM part numbers matching what the user is typing for this exact vehicle. Do not use generic boilerplate templates.`,
        config: {
          tools: [{ googleSearch: {} }],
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

      const parsed = JSON.parse(response.text || '{"suggestions":[]}');
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suggestions: (parsed.suggestions || []).slice(0, 7) }),
      };
    }

    // MODE B: Full part details + local supplier search
    const locationContext = coords
      ? `User GPS coordinates: Latitude ${coords.lat}, Longitude ${coords.lng} (Area: ${locationLabel || 'Local'})`
      : `User Location: ${locationLabel || 'Gqeberha, South Africa'}`;

    const prompt = `
You are an automotive parts sourcing specialist.
Search the live web for real, purchasable automotive parts matching:
- Part Query: "${query}"
- Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.engineOrTrim || 'Standard'})
- ${locationContext}
- User's Previously Used Suppliers: ${previousVendors.length > 0 ? previousVendors.join(', ') : 'None yet'}

Instructions:
1. Identify exact OEM and reputable aftermarket part numbers, specifications, category, and post-purchase storage/handling guidelines.
2. Search for real automotive parts suppliers/retailers near the user's location with store name, branch, full address, phone number, website, estimated price, numeric price, estimated distance in km, and availability.
3. Return structured JSON strictly matching the schema.
`;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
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
                    description: 'One of: brake, filter, ignition, battery, suspension, fluid, general',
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

    const parsed = JSON.parse(response.text || '{"parts":[]}');
    const normalizedPrev = previousVendors.map((v: string) => v.toLowerCase().trim());

    const enrichedParts = (parsed.parts || []).map((part: any) => {
      const options = (part.supplierOptions || []).map((opt: any) => {
        const storeLower = (opt.storeName || '').toLowerCase();
        const isPreviousSupplier = normalizedPrev.some(
          (prev: string) => prev && (storeLower.includes(prev) || prev.includes(storeLower))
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
        return (a.estimatedDistanceKm ?? 999) - (b.estimatedDistanceKm ?? 999);
      });

      return {
        ...part,
        supplierOptions: options,
      };
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parts: enrichedParts }),
    };
  } catch (error: any) {
    console.error('search-parts error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message || 'Failed to fetch parts from AI search.' }),
    };
  }
};