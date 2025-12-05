/**
 * POST /api/pedagogical-outputs
 * Crea un nuevo registro en Airtable
 */

const Airtable = require('airtable');

// Configurar Airtable
const base = new Airtable({
  apiKey: process.env.AIRTABLE_API_KEY,
}).base(process.env.AIRTABLE_BASE_ID);

const TABLE_NAME = process.env.AIRTABLE_TABLE_NAME || 'Pedagogical Outputs';

module.exports = async (req, res) => {
  // Solo permitir POST
  if (req.method !== 'POST') {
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
    const { data } = req.body;

    // Validar datos requeridos
    if (!data || !data.run_id || !data.output_json || typeof data.needs_clarification !== 'boolean') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields: run_id, output_json, needs_clarification',
      });
    }

    // Crear registro en Airtable
    const record = await base(TABLE_NAME).create([
      {
        fields: {
          'Run ID': data.run_id,
          'Output JSON': JSON.stringify(data.output_json),
          'Needs Clarification': data.needs_clarification,
          'Created At': new Date().toISOString(),
        },
      },
    ]);

    const createdRecord = record[0];

    // Formatear respuesta similar a Strapi para mantener compatibilidad
    return res.status(201).json({
      data: {
        id: createdRecord.id,
        attributes: {
          run_id: data.run_id,
          output_json: data.output_json,
          needs_clarification: data.needs_clarification,
          createdAt: createdRecord.fields['Created At'] || new Date().toISOString(),
          updatedAt: createdRecord.fields['Updated At'] || new Date().toISOString(),
        },
      },
    });
  } catch (error) {
    console.error('Error creating record:', error);
    
    // Manejar errores específicos de Airtable
    if (error.error) {
      return res.status(400).json({
        error: 'Bad Request',
        message: error.error.message || 'Error creating record in Airtable',
      });
    }

    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Error creating record',
    });
  }
};

