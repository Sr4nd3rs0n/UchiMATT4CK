// Servicio de sincronizacion con MITRE ATT&CK
// Descarga el bundle STIX 2.1 del repositorio oficial de MITRE en GitHub
// y sincroniza tacticas y tecnicas en nuestra base de datos
//
// Fuente: https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json
// Formato: STIX 2.1 Bundle (JSON con objetos tipados)
const https = require('https');
const { Tactic, Technique } = require('../models');
const logger = require('../config/logger');

// URL del bundle STIX de Enterprise ATT&CK
const ATTACK_URL = 'https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json';
const DOWNLOAD_TIMEOUT_MS = 120_000;
const MAX_DOWNLOAD_BYTES = 128 * 1024 * 1024;

// ============================================================
// Descargar el bundle STIX desde GitHub
// ============================================================
// Usamos https nativo para no anadir dependencias
// El archivo es grande (~40MB), asi que lo leemos por chunks
function downloadBundle() {
  return new Promise((resolve, reject) => {
    logger.info('Descargando bundle STIX de MITRE ATT&CK...');

    const req = https.get(ATTACK_URL, (res) => {
      // Seguir redirects (GitHub a veces redirige)
      // VULN-17: validar que el redirect sea a un dominio permitido
      if (res.statusCode === 301 || res.statusCode === 302) {
        const redirectUrl = res.headers.location;
        const ALLOWED_HOSTS = ['raw.githubusercontent.com', 'objects.githubusercontent.com', 'github.com'];
        try {
          const parsed = new URL(redirectUrl);
          if (!ALLOWED_HOSTS.includes(parsed.hostname) || parsed.protocol !== 'https:') {
            res.destroy();
            reject(new Error(`Redirect a dominio no permitido: ${parsed.hostname}`));
            return;
          }
        } catch {
          res.destroy();
          reject(new Error('URL de redirect inválida'));
          return;
        }
        const req2 = https.get(redirectUrl, (redirectRes) => {
          collectResponse(redirectRes, resolve, reject);
        });
        req2.setTimeout(DOWNLOAD_TIMEOUT_MS, () => { req2.destroy(); reject(new Error('Timeout descargando bundle (redirect)')); });
        req2.on('error', reject);
        return;
      }

      if (res.statusCode !== 200) {
        res.destroy();
        reject(new Error(`Error descargando bundle: HTTP ${res.statusCode}`));
        return;
      }

      collectResponse(res, resolve, reject);
    });
    req.setTimeout(DOWNLOAD_TIMEOUT_MS, () => { req.destroy(); reject(new Error('Timeout descargando bundle STIX')); });
    req.on('error', reject);
  });
}

// Helper: leer todos los chunks de una respuesta HTTP
function collectResponse(res, resolve, reject) {
  const chunks = [];
  let totalBytes = 0;
  res.on('data', (chunk) => {
    totalBytes += chunk.length;
    if (totalBytes > MAX_DOWNLOAD_BYTES) {
      res.destroy();
      reject(new Error(`Bundle STIX excede el límite de ${MAX_DOWNLOAD_BYTES / 1024 / 1024} MB`));
      return;
    }
    chunks.push(chunk);
  });
  res.on('end', () => {
    try {
      const data = JSON.parse(Buffer.concat(chunks).toString());
      logger.info(`Bundle descargado: ${data.objects?.length || 0} objetos STIX`);
      resolve(data);
    } catch (err) {
      reject(new Error('Error parseando el bundle STIX: ' + err.message));
    }
  });
  res.on('error', reject);
}

// ============================================================
// Extraer tacticas del bundle STIX
// ============================================================
// En STIX, las tacticas son objetos de tipo "x-mitre-tactic"
// Filtramos las que no estan revocadas ni deprecadas
function extractTactics(bundle) {
  return bundle.objects
    .filter(obj =>
      obj.type === 'x-mitre-tactic' &&
      !obj.revoked &&
      !obj.x_mitre_deprecated
    )
    .map(obj => ({
      attackId: obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id,
      name: obj.name,
      stixId: obj.id,
      shortName: obj.x_mitre_shortname,
      description: obj.description || '',
      matrix: 'enterprise',
      version: obj.modified || obj.created
    }))
    .filter(t => t.attackId);  // Solo las que tienen ID valido
}

// ============================================================
// Extraer tecnicas del bundle STIX
// ============================================================
// En STIX, las tecnicas son objetos de tipo "attack-pattern"
// Las sub-tecnicas tienen x_mitre_is_subtechnique = true
function extractTechniques(bundle) {
  // Primero construimos un mapa de STIX ID -> ATT&CK ID
  // para resolver las referencias de las sub-tecnicas a sus padres
  const stixToAttackId = {};
  bundle.objects
    .filter(obj => obj.type === 'attack-pattern')
    .forEach(obj => {
      const attackId = obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id;
      if (attackId) {
        stixToAttackId[obj.id] = attackId;
      }
    });

  // Construimos un mapa de STIX ID de tactica -> ATT&CK ID de tactica
  const tacticStixToAttackId = {};
  bundle.objects
    .filter(obj => obj.type === 'x-mitre-tactic')
    .forEach(obj => {
      const attackId = obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id;
      if (attackId) {
        tacticStixToAttackId[obj.x_mitre_shortname] = attackId;
      }
    });

  // Extraer mitigaciones para asociarlas a tecnicas
  // Las relaciones en STIX se representan como objetos "relationship"
  const mitigations = extractMitigations(bundle);

  return bundle.objects
    .filter(obj =>
      obj.type === 'attack-pattern' &&
      !obj.revoked &&
      !obj.x_mitre_deprecated
    )
    .map(obj => {
      const attackId = obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id;
      if (!attackId) return null;

      // Resolver las tacticas a las que pertenece esta tecnica
      // STIX usa kill_chain_phases con phase_name que coincide con x_mitre_shortname
      const tacticRefs = (obj.kill_chain_phases || [])
        .filter(phase => phase.kill_chain_name === 'mitre-attack')
        .map(phase => tacticStixToAttackId[phase.phase_name])
        .filter(Boolean);

      // Determinar si es sub-tecnica y encontrar su padre
      let parentTechnique = null;
      if (obj.x_mitre_is_subtechnique) {
        // El padre se obtiene del attackId: T1566.001 -> T1566
        parentTechnique = attackId.split('.')[0];
      }

      return {
        attackId,
        name: obj.name,
        stixId: obj.id,
        tacticRefs,
        parentTechnique,
        platforms: obj.x_mitre_platforms || [],
        dataSources: (obj.x_mitre_data_sources || []).join(', '),
        detection: obj.x_mitre_detection || '',
        description: obj.description || '',
        mitigations: mitigations[attackId] || [],
        version: obj.modified || obj.created
      };
    })
    .filter(Boolean);
}

// ============================================================
// Extraer mitigaciones y mapearlas a tecnicas
// ============================================================
// Las mitigaciones son "course-of-action" en STIX
// Se relacionan con tecnicas via objetos "relationship" con tipo "mitigates"
function extractMitigations(bundle) {
  // Mapa de STIX ID -> datos de la mitigacion
  const mitigationMap = {};
  bundle.objects
    .filter(obj =>
      obj.type === 'course-of-action' &&
      !obj.revoked &&
      !obj.x_mitre_deprecated
    )
    .forEach(obj => {
      const mitId = obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id;
      if (mitId) {
        mitigationMap[obj.id] = {
          mitigationId: mitId,
          name: obj.name,
          description: obj.description || ''
        };
      }
    });

  // Mapa de ATT&CK ID de tecnica -> array de mitigaciones
  const techniqueMitigations = {};

  // Mapa de STIX ID -> ATT&CK ID para tecnicas
  const stixToAttack = {};
  bundle.objects
    .filter(obj => obj.type === 'attack-pattern')
    .forEach(obj => {
      const aId = obj.external_references?.find(r => r.source_name === 'mitre-attack')?.external_id;
      if (aId) stixToAttack[obj.id] = aId;
    });

  // Procesar las relaciones de tipo "mitigates"
  bundle.objects
    .filter(obj =>
      obj.type === 'relationship' &&
      obj.relationship_type === 'mitigates' &&
      !obj.revoked
    )
    .forEach(rel => {
      const mitigation = mitigationMap[rel.source_ref];
      const techniqueAttackId = stixToAttack[rel.target_ref];

      if (mitigation && techniqueAttackId) {
        if (!techniqueMitigations[techniqueAttackId]) {
          techniqueMitigations[techniqueAttackId] = [];
        }
        techniqueMitigations[techniqueAttackId].push({
          ...mitigation,
          description: rel.description || mitigation.description
        });
      }
    });

  return techniqueMitigations;
}

// ============================================================
// FUNCION PRINCIPAL: sincronizar ATT&CK con la base de datos
// ============================================================
// 1. Descarga el bundle STIX
// 2. Extrae tacticas y tecnicas
// 3. Upsert en MongoDB (actualiza si existe, crea si no)
// Devuelve un resumen de la operacion
async function syncAttack() {
  const startTime = Date.now();
  logger.info('Iniciando sincronizacion ATT&CK...');

  // 1. Descargar el bundle
  const bundle = await downloadBundle();

  // 2. Extraer datos
  const tactics = extractTactics(bundle);
  const techniques = extractTechniques(bundle);

  logger.info(`Extraidas ${tactics.length} tacticas y ${techniques.length} tecnicas`);

  // 3. Upsert tacticas
  let tacticsUpdated = 0;
  let tacticsCreated = 0;

  for (const tactic of tactics) {
    const result = await Tactic.updateOne(
      { attackId: tactic.attackId },    // Filtro: buscar por attackId
      {
        $set: {
          ...tactic,
          lastSync: new Date()
        }
      },
      { upsert: true }                  // Si no existe, crear
    );

    if (result.upsertedCount > 0) {
      tacticsCreated++;
    } else if (result.modifiedCount > 0) {
      tacticsUpdated++;
    }
  }

  // 4. Upsert tecnicas
  let techniquesUpdated = 0;
  let techniquesCreated = 0;

  for (const technique of techniques) {
    const result = await Technique.updateOne(
      { attackId: technique.attackId },
      {
        $set: {
          ...technique,
          lastSync: new Date()
        }
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      techniquesCreated++;
    } else if (result.modifiedCount > 0) {
      techniquesUpdated++;
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);

  const summary = {
    duration: `${duration}s`,
    tactics: {
      total: tactics.length,
      created: tacticsCreated,
      updated: tacticsUpdated
    },
    techniques: {
      total: techniques.length,
      created: techniquesCreated,
      updated: techniquesUpdated
    },
    syncedAt: new Date().toISOString()
  };

  logger.info('Sincronizacion ATT&CK completada', summary);
  return summary;
}

module.exports = { syncAttack };