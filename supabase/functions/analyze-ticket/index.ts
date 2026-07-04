const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface AnalyzeTicketRequest {
  imageDataUrl?: unknown;
  today?: unknown;
}

/**
 * Supabase Edge Functions se ejecutan con Deno, no con el runtime de Angular.
 * Esta declaración solo aporta tipos al editor; no genera código JavaScript.
 */
declare namespace Deno {
  namespace env {
    function get(name: string): string | undefined;
  }

  function serve(
    handler: (request: Request) => Response | Promise<Response>
  ): void;
}

interface ParsedTicketPayload {
  concepto?: unknown;
  monto?: unknown;
  comercio?: unknown;
  fecha_gasto?: unknown;
  descripcion?: unknown;
  metodo_pago?: unknown;
  confianza?: unknown;
}

interface AnalyzeTicketResult {
  concepto: string;
  monto: number | null;
  comercio: string;
  fecha_gasto: string;
  descripcion: string;
  metodo_pago: string;
  confianza: 'alta' | 'media' | 'baja';
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });

const isValidDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido.' }, 405);
  }

  const groqApiKey = Deno.env.get('GROQ_API_KEY');
  if (!groqApiKey) {
    console.error('Falta configurar el secreto GROQ_API_KEY.');
    return jsonResponse(
      { error: 'El servicio de IA todavía no está configurado.' },
      500
    );
  }

  let body: AnalyzeTicketRequest;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'La solicitud no contiene JSON válido.' }, 400);
  }

  const imageDataUrl =
    typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
  const today =
    typeof body.today === 'string' && isValidDate(body.today)
      ? body.today
      : new Date().toISOString().slice(0, 10);

  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(imageDataUrl)) {
    return jsonResponse(
      { error: 'La imagen del ticket no tiene un formato válido.' },
      400
    );
  }

  const requestBytes = new TextEncoder().encode(imageDataUrl).byteLength;
  if (requestBytes > 4 * 1024 * 1024) {
    return jsonResponse(
      {
        error:
          'La imagen es demasiado grande. Usa una foto de menor resolución o recórtala.',
      },
      413
    );
  }

  try {
    const groqResponse = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqApiKey}`,
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-4-scout-17b-16e-instruct',
          max_tokens: 512,
          temperature: 0.1,
          messages: [
            {
              role: 'system',
              content: `Eres un asistente experto en análisis de tickets y recibos de compra mexicanos.
Cuando recibas una imagen de un ticket, extraes la información y respondes ÚNICAMENTE con un JSON válido.
Sin markdown, sin bloques de código, sin explicaciones. Solo el JSON puro.`,
            },
            {
              role: 'user',
              content: [
                {
                  type: 'image_url',
                  image_url: { url: imageDataUrl, detail: 'high' },
                },
                {
                  type: 'text',
                  text: `Analiza este ticket y devuelve exactamente este JSON sin nada más:
{
  "concepto": "máximo 3 palabras: Supermercado | Comida rápida | Farmacia | Gasolina | Restaurante | Tienda | Transporte | Servicios | Otro",
  "monto": número TOTAL FINAL en MXN sin $ ni comas, o null,
  "comercio": "nombre del negocio como aparece en el ticket, o cadena vacía",
  "fecha_gasto": "YYYY-MM-DD o ${today} si no se ve",
  "descripcion": "hasta 4 artículos principales separados por coma, máx 80 chars, o cadena vacía",
  "metodo_pago": "efectivo | débito | crédito | transferencia",
  "confianza": "alta | media | baja"
}
Reglas:
- monto: busca TOTAL, TOTAL A PAGAR o IMPORTE al final del ticket
- confianza alta: monto + comercio + fecha claramente visibles
- confianza media: alguno borroso o faltante
- confianza baja: ticket ilegible
- metodo_pago: EFECTIVO→efectivo, DÉBITO/DEBIT→débito, CRÉDITO/CREDIT→crédito, SPEI→transferencia`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!groqResponse.ok) {
      const providerBody = await groqResponse.text().catch(() => '');
      console.error('Groq API error:', groqResponse.status, providerBody);

      if (groqResponse.status === 429) {
        return jsonResponse(
          {
            error:
              'Demasiadas solicitudes. Espera unos segundos e intenta de nuevo.',
          },
          429
        );
      }

      if (groqResponse.status === 401 || groqResponse.status === 403) {
        return jsonResponse(
          { error: 'La credencial del servicio de IA debe renovarse.' },
          502
        );
      }

      return jsonResponse(
        { error: `Error ${groqResponse.status} al contactar la IA.` },
        502
      );
    }

    const groqData = await groqResponse.json();
    const rawText = groqData?.choices?.[0]?.message?.content ?? '{}';
    const cleanText = String(rawText)
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/gi, '')
      .trim();

    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(cleanText);
    } catch {
      console.error('JSON inválido de Groq:', cleanText);
      return jsonResponse(
        { error: 'La IA no devolvió un formato válido.' },
        502
      );
    }

    if (
      typeof parsedValue !== 'object' ||
      parsedValue === null ||
      Array.isArray(parsedValue)
    ) {
      return jsonResponse(
        { error: 'La IA no devolvió un objeto JSON válido.' },
        502
      );
    }

    const parsed = parsedValue as ParsedTicketPayload;
    const confianza =
      parsed.confianza === 'alta' ||
      parsed.confianza === 'media' ||
      parsed.confianza === 'baja'
        ? parsed.confianza
        : 'media';

    const result: AnalyzeTicketResult = {
      concepto: String(parsed.concepto ?? 'Gasto general'),
      monto: parsed.monto != null ? Number(parsed.monto) : null,
      comercio: String(parsed.comercio ?? ''),
      fecha_gasto: String(parsed.fecha_gasto ?? today),
      descripcion: String(parsed.descripcion ?? ''),
      metodo_pago: String(parsed.metodo_pago ?? 'efectivo'),
      confianza,
    };

    return jsonResponse(result);
  } catch (error) {
    console.error('Error inesperado en analyze-ticket:', error);
    return jsonResponse(
      { error: 'Ocurrió un error inesperado al analizar el ticket.' },
      500
    );
  }
});
