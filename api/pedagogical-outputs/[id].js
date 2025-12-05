/**
 * GET /api/pedagogical-outputs/:id
 * Obtiene un registro específico de Airtable por su Run ID
 */

const Airtable = require('airtable');

// Configurar Airtable
const base = new Airtable({
  apiKey: process.env.AIRTABLE_API_KEY,
}).base(process.env.AIRTABLE_BASE_ID);

const TABLE_NAME = process.env.AIRTABLE_TABLE_NAME || 'Pedagogical Outputs';

module.exports = async (req, res) => {
  // Solo permitir GET
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Validar autenticación
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Bearer token required' });
  }

  const token = authHeader.replace('Bearer ', '');
  if (token !== process.env.API_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }

  try {
    // Obtener el Run ID de los parámetros de la URL
    // En Vercel, el parámetro puede venir de req.query o de la URL directamente
    let runId = req.query.id || req.query.runId || req.query.run_id;
    
    // Si no está en query, extraerlo de la URL
    if (!runId && req.url) {
      const urlParts = req.url.split('/');
      const lastPart = urlParts[urlParts.length - 1];
      // Remover query string si existe
      runId = lastPart.split('?')[0];
      // Si es 'latest', no es un ID válido
      if (runId === 'latest' || runId === '') {
        runId = null;
      }
    }

    if (!runId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Run ID parameter is required',
      });
    }

    // Buscar el registro por Run ID en Airtable
    const records = await base(TABLE_NAME)
      .select({
        filterByFormula: `{Run ID} = "${runId}"`,
        maxRecords: 1,
      })
      .firstPage();

    if (!records || records.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Record with Run ID "${runId}" not found`,
      });
    }

    const record = records[0];

    const fields = record.fields;

    // Parsear el JSON almacenado como string
    let outputJson;
    try {
      outputJson = typeof fields['Output JSON'] === 'string' 
        ? JSON.parse(fields['Output JSON']) 
        : fields['Output JSON'];
    } catch (parseError) {
      console.error('Error parsing Output JSON:', parseError);
      outputJson = fields['Output JSON'] || {};
    }

    // Formatear respuesta similar a Strapi para mantener compatibilidad
    return res.status(200).json({
      data: {
        id: record.id,
        documentId: record.id, // Compatibilidad con Strapi v5
        attributes: {
          run_id: fields['Run ID'] || '',
          output_json: outputJson,
          needs_clarification: fields['Needs Clarification'] || false,
          createdAt: fields['Created At'] || new Date().toISOString(),
          updatedAt: fields['Updated At'] || fields['Created At'] || new Date().toISOString(),
        },
      },
      meta: {},
    });
  } catch (error) {
    console.error('Error fetching record by ID:', error);
    
    // Manejar errores específicos de Airtable
    if (error.error) {
      return res.status(400).json({
        error: 'Bad Request',
        message: error.error.message || 'Error fetching record from Airtable',
      });
    }

    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Error fetching record by Run ID',
    });
  }
};

