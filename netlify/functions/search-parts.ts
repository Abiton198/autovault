import { Handler } from '@netlify/functions';
import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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

  try {
    const body = JSON.parse(event.body || '{}');
    const {
      query,
      vehicle,
      locationLabel,
      coords,
      previousVendors = [],
    } = body;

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
1. Identify the exact OEM and reputable aftermarket part numbers, specifications, category, and post-purchase storage/handling guidelines.
2. Search for real automotive parts suppliers/retailers near the user's location (e.g. Midas, Goldwagen, AutoZone, Start My Car, Bosch Car Service, Alert Engine Parts, or local branches in that city/area).
3. For each supplier option, provide:
   - Supplier store name & specific branch
   - Full street address
   - Contact phone number and website/email if available
   - Estimated price in local currency (e.g. ZAR R)
   - Estimated distance in kilometers (numeric value, e.g. 3.4) from the user's coordinates/location
   - Stock availability note
4. Return structured JSON strictly matching the schema.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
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

    // Enrich and sort supplier options by Previous Purchase History first, then Nearest Distance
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
