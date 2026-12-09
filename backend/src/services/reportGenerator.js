/**
 * reportGenerator.js — Generador de informes DOCX con imágenes
 *
 * Pipeline:
 *  1. Extrae IDs de imagen de todos los campos HTML
 *  2. Carga imágenes de MongoDB y calcula dimensiones (image-size)
 *  3. html2ooxml genera OOXML (texto) + imageRefs (imágenes separadas)
 *  4. ImageModule maneja {%image} en el template loop
 *  5. docxtemplater renderiza la plantilla con ImageModule
 */

'use strict';

const Docxtemplater = require('docxtemplater');
const PizZip = require('pizzip');
const { imageSize: sizeOf } = require('image-size');
const { Engagement, EngagementType, Finding, Template, Image } = require('../models');
const logger = require('../config/logger');
const html2ooxml = require('../lib/html2ooxml');
const ImageModule = require('../lib/imageModule');

const TEXT_AREA_PX = 602;
const MAX_HEIGHT_PX = 756;
const WIDTH_RATIOS = { small: 0.5, medium: 0.75, large: 1.0 };

// ============================================================
// Convertir HTML a texto plano (backward-compatible)
// ============================================================
function htmlToPlainText(html) {
  if (!html || typeof html !== 'string') return '';
  if (!/<[^>]+>/.test(html)) return html;

  let text = html;
  text = text.replace(/<img[^>]*>/gi, '');
  text = text.replace(/<th[^>]*>([\s\S]*?)<\/th>/gi, (_, c) => stripTags(c).trim() + '\t');
  text = text.replace(/<td[^>]*>([\s\S]*?)<\/td>/gi, (_, c) => stripTags(c).trim() + '\t');
  text = text.replace(/<tr[^>]*>/gi, '');
  text = text.replace(/<\/tr>/gi, '\n');
  text = text.replace(/<\/?table[^>]*>/gi, '\n');
  text = text.replace(/<\/?t(?:head|body|foot)[^>]*>/gi, '');
  text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, c) => '  - ' + stripTags(c).trim() + '\n');
  text = text.replace(/<\/?[uo]l[^>]*>/gi, '\n');
  text = text.replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (_, c) => '\n' + stripTags(c).trim().toUpperCase() + '\n');
  text = text.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_, c) => '\n' + decodeEntities(c) + '\n');
  text = text.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, c) => '\n' + decodeEntities(c) + '\n');
  text = text.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, c) => decodeEntities(c));
  text = text.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, c) => '> ' + stripTags(c).trim() + '\n');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>/gi, '\n');
  text = text.replace(/<p[^>]*>/gi, '');
  text = text.replace(/<hr[^>]*>/gi, '\n---\n');
  text = text.replace(/<[^>]+>/g, '');
  text = decodeEntities(text);
  text = text.replace(/\n{3,}/g, '\n\n').replace(/\t\n/g, '\n').trim();
  return text;
}

function stripTags(html) {
  if (!html) return '';
  return html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
}

function decodeEntities(text) {
  if (!text) return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

// ============================================================
// Extraer IDs de imagen de HTML (ObjectId = 24 hex chars)
// ============================================================
function extractImageIds(html) {
  if (!html) return [];
  const ids = [];
  const re = /<img[^>]+src=["']([0-9a-f]{24})["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    ids.push(m[1]);
  }
  return ids;
}

// ============================================================
// Construir mapa de datos de imagen desde MongoDB
// ============================================================
async function buildImageDataMap(imageIds) {
  if (imageIds.length === 0) return {};

  const unique = [...new Set(imageIds)];
  const images = await Image.find({ _id: { $in: unique } }).lean();
  const map = {};

  for (const img of images) {
    try {
      const dataUri = img.value;
      const commaIdx = dataUri.indexOf(',');
      if (commaIdx === -1) continue;

      const meta = dataUri.substring(0, commaIdx);
      const base64 = dataUri.substring(commaIdx + 1);
      const buffer = Buffer.from(base64, 'base64');

      const mimeMatch = meta.match(/data:([^;]+)/);
      const contentType = mimeMatch ? mimeMatch[1] : 'image/png';
      const extension = contentType.split('/')[1] || 'png';

      const dims = sizeOf(buffer);

      map[img._id.toString()] = {
        buffer,
        naturalWidth: dims.width || 400,
        naturalHeight: dims.height || 300,
        extension: extension.replace('jpeg', 'jpg'),
        contentType
      };
    } catch (err) {
      logger.warn(`No se pudo procesar imagen ${img._id}: ${err.message}`);
    }
  }

  return map;
}

// ============================================================
// processHtmlField — Texto OOXML + imageRefs para template loop
// ============================================================
function processHtmlField(html, imageDataMap, imageCounter) {
  if (!html || typeof html !== 'string') {
    return { text: '', xml: '', imageRefs: [] };
  }

  const { xml, imageRefs } = html2ooxml(html, {
    imageDataMap,
    imageCounter,
    inlineImages: false
  });
  const text = htmlToPlainText(html);

  return { text, xml, imageRefs };
}

// ============================================================
// Inyectar OOXML (texto rico + imágenes) post-render
// ============================================================
// docxtemplater solo inserta texto plano. Para inyectar OOXML
// (párrafos formateados + wp:inline drawings), usamos marcadores:
// 1. Ponemos un marcador único en los datos de cada campo HTML
// 2. docxtemplater renderiza el marcador como texto
// 3. Post-render: reemplazamos el <w:p> del marcador con el OOXML real
function injectOoxmlIntoZip(zip, xmlMap) {
  if (!xmlMap || Object.keys(xmlMap).length === 0) return;

  const docPath = 'word/document.xml';
  let docXml = zip.file(docPath).asText();

  for (const [marker, ooxml] of Object.entries(xmlMap)) {
    const idx = docXml.indexOf(marker);
    if (idx === -1) continue;

    // Buscar el <w:p> que contiene el marcador
    let pStart = -1;
    let searchPos = idx;
    while (searchPos >= 0) {
      const pos = docXml.lastIndexOf('<w:p', searchPos);
      if (pos === -1) break;
      const nextChar = docXml[pos + 4];
      if (nextChar === '>' || nextChar === ' ') {
        pStart = pos;
        break;
      }
      searchPos = pos - 1;
    }
    if (pStart === -1) continue;

    let pEnd = docXml.indexOf('</w:p>', idx);
    if (pEnd === -1) continue;
    pEnd += '</w:p>'.length;

    docXml = docXml.substring(0, pStart) + (ooxml || '<w:p/>') + docXml.substring(pEnd);
  }

  zip.file(docPath, docXml);
}

// ============================================================
// Inyectar imágenes binarias en el zip post-render
// ============================================================
function injectImagesIntoZip(zip, allImageRefs) {
  if (allImageRefs.length === 0) return;

  // 1. Leer document.xml
  const docPath = 'word/document.xml';
  let docXml = zip.file(docPath).asText();

  // 2. Leer rels existentes
  const relsPath = 'word/_rels/document.xml.rels';
  let relsXml = zip.file(relsPath).asText();

  // Encontrar el rId más alto existente
  const rIdRe = /Id="rId(\d+)"/g;
  let maxRId = 0;
  let rm;
  while ((rm = rIdRe.exec(relsXml)) !== null) {
    const n = parseInt(rm[1], 10);
    if (n > maxRId) maxRId = n;
  }

  // 3. Leer [Content_Types].xml
  const ctPath = '[Content_Types].xml';
  let ctXml = zip.file(ctPath).asText();

  const addedExtensions = new Set();

  for (const ref of allImageRefs) {
    maxRId++;
    const rId = `rId${maxRId}`;
    const mediaFileName = `image_uchi_${maxRId}.${ref.extension}`;
    const mediaPath = `word/media/${mediaFileName}`;

    // Reemplazar placeholder en document.xml
    docXml = docXml.split(ref.placeholder).join(rId);

    // Añadir archivo de imagen al zip
    zip.file(mediaPath, ref.buffer);

    // Añadir relación
    const relEntry = `<Relationship Id="${rId}" ` +
      `Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" ` +
      `Target="media/${mediaFileName}"/>`;
    relsXml = relsXml.replace('</Relationships>', relEntry + '</Relationships>');

    // Añadir content type si no existe
    if (!addedExtensions.has(ref.extension)) {
      const extLower = ref.extension.toLowerCase();
      if (!ctXml.includes(`Extension="${extLower}"`)) {
        const ctEntry = `<Default Extension="${extLower}" ContentType="${ref.contentType}"/>`;
        ctXml = ctXml.replace('</Types>', ctEntry + '</Types>');
      }
      addedExtensions.add(ref.extension);
    }
  }

  // 4. Escribir de vuelta al zip
  zip.file(docPath, docXml);
  zip.file(relsPath, relsXml);
  zip.file(ctPath, ctXml);
}

// ============================================================
// Helpers de mapeo pwndoc
// ============================================================
function severityToPriority(severity) {
  const map = { critical: 1, high: 2, medium: 3, low: 4, info: 4 };
  return map[severity] || 3;
}

function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ============================================================
// Preparar datos para la plantilla
// Tags compatibles con pwndoc-ng + extras UchiMATT&CK
// ============================================================
function prepareReportData(engagement, findings, imageDataMap = {}, customFieldDefs = []) {
  const findingsByTactic = {};
  const allFindings = [];
  const imageCounter = { value: 10000 };
  const xmlInjections = {};
  let xmlMarkerCounter = 0;
  let findingIdx = 0;

  // Build session label/order maps from engagement.tabSessions
  const sessionLabelMap = { initial: 'Initial Execution' };
  const sessionOrderMap = { initial: 0 };
  if (engagement.tabSessions) {
    for (const [, tabSess] of engagement.tabSessions) {
      if (Array.isArray(tabSess)) {
        for (const s of tabSess) {
          if (!sessionLabelMap[s.key]) sessionLabelMap[s.key] = s.label;
          if (sessionOrderMap[s.key] == null) sessionOrderMap[s.key] = s.order;
        }
      }
    }
  }

  const findingDataById = {};
  const rawFindingById = {};

  // Nombres de campo pwndoc-compatible para los campos HTML
  const htmlFields = [
    { src: 'redTeam.procedure',        key: 'description' },
    { src: 'redTeam.commands',         key: 'poc' },
    { src: 'blueTeam.detectionMethod', key: 'observation' },
    { src: 'blueTeam.detectionGaps',   key: 'blue_gaps' },
    { src: 'recommendations',          key: 'remediation' }
  ];

  findings.forEach(finding => {
    const tacticId = finding.tacticRef?.attackId || 'Sin tactica';
    const tacticName = finding.tacticRef?.name || 'Sin tactica';

    if (!findingsByTactic[tacticId]) {
      findingsByTactic[tacticId] = {
        tactic_id: tacticId,
        tactic_name: tacticName,
        findings: []
      };
    }

    findingIdx++;

    const findingData = {
      // === pwndoc-compatible ===
      identifier: `IDX-${String(findingIdx).padStart(3, '0')}`,
      title: finding.title,
      vulnType: finding.techniqueRef?.name || '',
      severity: finding.severity,
      priority: severityToPriority(finding.severity),
      status: finding.status === 'validated' ? 0 : 1,
      category: tacticName,
      affected: '',
      references: [],
      cvss: {
        vectorString: '',
        baseMetricScore: '',
        baseSeverity: capitalizeFirst(finding.severity),
        cellColor: ''
      },

      // === UchiMATT&CK specific ===
      technique_id: finding.techniqueRef?.attackId || '',
      technique_name: finding.techniqueRef?.name || '',
      tactic_id: tacticId,
      tactic_name: tacticName,
      red_tools: (finding.redTeam?.tools || []).join(', '),
      red_outcome: finding.redTeam?.outcome || '',
      blue_detected: finding.blueTeam?.detected ? 'Sí' : 'No',
      blue_detection_status: finding.blueTeam?.detectionStatus || '',
      blue_time_to_detect: finding.blueTeam?.timeToDetect || '',
      blue_time_to_respond: finding.blueTeam?.timeToRespond || '',
      blue_logs: finding.blueTeam?.logsCollected || ''
    };

    const findingImages = [];

    for (const field of htmlFields) {
      const parts = field.src.split('.');
      let value = finding;
      for (const p of parts) {
        value = value?.[p];
      }
      const html = value || '';
      const { text, xml, imageRefs } = processHtmlField(html, imageDataMap, imageCounter);

      if (xml) {
        const marker = `__UCHIXM_${xmlMarkerCounter++}__`;
        findingData[field.key] = marker;
        xmlInjections[marker] = xml;
      } else {
        findingData[field.key] = text;
      }

      const fieldImages = imageRefs.map(ref => ({
        image: { data: ref.buffer, widthPreset: ref.widthPreset },
        caption: ref.caption || ''
      }));
      findingData[`${field.key}_images`] = fieldImages;
      findingImages.push(...fieldImages);
    }

    // Backward compat aliases (old UchiMATT&CK field names)
    findingData.red_procedure = findingData.description;
    findingData.red_commands = findingData.poc;
    findingData.blue_detection_method = findingData.observation;
    findingData.recommendations = findingData.remediation;
    findingData.red_procedure_images = findingData.description_images;
    findingData.red_commands_images = findingData.poc_images;
    findingData.blue_detection_method_images = findingData.observation_images;
    findingData.recommendations_images = findingData.remediation_images;

    // OOXML aliases for {@..._xml} tags in templates.
    // {@} tags in docxtemplater replace the whole <w:p> with raw XML,
    // so we pass the actual OOXML (not markers which need a <w:p> wrapper).
    function resolveToOoxml(fieldKey) {
      const val = findingData[fieldKey];
      if (!val) return '';
      const ooxml = xmlInjections[val];
      if (ooxml) return ooxml;
      const esc = val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<w:p><w:r><w:t xml:space="preserve">${esc}</w:t></w:r></w:p>`;
    }
    findingData.red_procedure_xml = resolveToOoxml('description');
    findingData.red_commands_xml = resolveToOoxml('poc');
    findingData.blue_detection_method_xml = resolveToOoxml('observation');
    findingData.blue_gaps_xml = resolveToOoxml('blue_gaps');
    findingData.recommendations_xml = resolveToOoxml('remediation');
    findingData.red_evidence_xml = resolveToOoxml('description');

    // Custom fields: map each to its configured templateTag
    const cfValues = finding.customFields instanceof Map
      ? Object.fromEntries(finding.customFields)
      : (finding.customFields || {});

    for (const def of customFieldDefs) {
      const tag = def.templateTag || def.key;
      const rawVal = cfValues[def.key];

      if (def.fieldType === 'richtext' && rawVal) {
        const { text, xml, imageRefs } = processHtmlField(rawVal, imageDataMap, imageCounter);
        if (xml) {
          const marker = `__UCHIXM_${xmlMarkerCounter++}__`;
          findingData[tag] = marker;
          xmlInjections[marker] = xml;
        } else {
          findingData[tag] = text;
        }
        const cfImages = imageRefs.map(ref => ({
          image: { data: ref.buffer, widthPreset: ref.widthPreset },
          caption: ref.caption || ''
        }));
        findingData[`${tag}_images`] = cfImages;
        findingImages.push(...cfImages);
      } else if (def.fieldType === 'checkbox') {
        findingData[tag] = rawVal ? 'Sí' : 'No';
      } else {
        findingData[tag] = rawVal != null ? String(rawVal) : '';
      }
    }

    findingData.images = findingImages;

    // Session info
    const sessionKey = finding.session || 'initial';
    findingData.session = sessionKey;
    findingData.session_label = sessionLabelMap[sessionKey] || sessionKey;

    // Track for retest chain linking
    const fId = (finding._id || finding.id)?.toString();
    if (fId) {
      findingDataById[fId] = findingData;
      rawFindingById[fId] = finding;
    }

    allFindings.push(findingData);
    findingsByTactic[tacticId].findings.push(findingData);
  });

  // === Retest chain linking ===
  // Follow carryOverFrom chain to find the root (initial) finding
  function findRootId(fId) {
    const f = rawFindingById[fId];
    if (!f?.carryOverFrom) return fId;
    const parentId = f.carryOverFrom.toString();
    if (!rawFindingById[parentId]) return fId;
    return findRootId(parentId);
  }

  // Group retest findings under their root
  const retestsByRoot = {};
  for (const [fId, finding] of Object.entries(rawFindingById)) {
    if (finding.carryOverFrom) {
      const rootId = findRootId(fId);
      if (rootId !== fId && findingDataById[rootId]) {
        if (!retestsByRoot[rootId]) retestsByRoot[rootId] = [];
        retestsByRoot[rootId].push(findingDataById[fId]);
      }
    }
  }

  // Attach retests to root findings with named tags: retest1, retest2, ...
  for (const [rootId, retests] of Object.entries(retestsByRoot)) {
    const rootData = findingDataById[rootId];
    if (!rootData) continue;
    retests.sort((a, b) =>
      (sessionOrderMap[a.session] ?? 999) - (sessionOrderMap[b.session] ?? 999)
    );
    rootData.has_retests = true;
    rootData.retest_count = retests.length;
    rootData.retests = retests;
    retests.forEach((rt, idx) => {
      rt.retest_number = idx + 1;
      rootData[`retest${idx + 1}`] = rt;
    });
  }

  // Default for findings without retests
  for (const fd of allFindings) {
    if (!fd.has_retests) {
      fd.has_retests = false;
      fd.retest_count = 0;
      fd.retests = [];
    }
  }

  // === Sessions grouping ===
  const sessionGroups = {};
  for (const fd of allFindings) {
    const sk = fd.session;
    if (!sessionGroups[sk]) {
      sessionGroups[sk] = {
        session_key: sk,
        session_label: fd.session_label,
        session_order: sessionOrderMap[sk] ?? 999,
        findings: [],
        total_findings: 0
      };
    }
    sessionGroups[sk].findings.push(fd);
    sessionGroups[sk].total_findings++;
  }
  const sessions = Object.values(sessionGroups)
    .sort((a, b) => a.session_order - b.session_order);

  // Estadísticas
  const totalFindings = findings.length;
  const detected = findings.filter(f =>
    f.blueTeam?.detectionStatus === 'detected' || f.blueTeam?.detectionStatus === 'blocked'
  ).length;
  const blocked = findings.filter(f =>
    f.blueTeam?.detectionStatus === 'blocked' || f.redTeam?.outcome === 'blocked'
  ).length;

  const severityCounts = {
    critical: findings.filter(f => f.severity === 'critical').length,
    high: findings.filter(f => f.severity === 'high').length,
    medium: findings.filter(f => f.severity === 'medium').length,
    low: findings.filter(f => f.severity === 'low').length,
    info: findings.filter(f => f.severity === 'info').length
  };

  const startDate = engagement.startDate?.toLocaleDateString('es-ES') || '';
  const endDate = engagement.endDate?.toLocaleDateString('es-ES') || '';
  const reportDate = new Date().toLocaleDateString('es-ES');

  return {
    data: {
      // === pwndoc-compatible audit level ===
      name: engagement.name,
      auditType: 'Purple Team',
      date: reportDate,
      date_start: startDate,
      date_end: endDate,
      language: 'es',

      company: {
        name: engagement.client?.name || '',
        shortName: ''
      },

      client: {
        email: engagement.client?.contactEmail || '',
        firstname: engagement.client?.contactName || '',
        lastname: '',
        phone: '',
        cell: '',
        title: ''
      },

      creator: {
        username: engagement.createdBy?.username || '',
        firstname: '',
        lastname: '',
        role: ''
      },

      collaborators: (engagement.team || []).map(m => ({
        username: m.userId?.username || '',
        firstname: '',
        lastname: '',
        role: m.role || '',
        email: m.userId?.email || ''
      })),

      scope: engagement.scope || '',
      status: engagement.status,
      notes: engagement.notes || '',

      // === pwndoc-compatible flat findings loop ===
      findings: allFindings,

      // === UchiMATT&CK: findings agrupados por táctica ===
      tactics: Object.values(findingsByTactic),

      // === UchiMATT&CK: findings agrupados por sesión (Initial, Retest 1, etc.) ===
      sessions,

      // === Estadísticas (UchiMATT&CK) ===
      total_findings: totalFindings,
      total_detected: detected,
      total_blocked: blocked,
      detection_rate: totalFindings > 0 ? Math.round((detected / totalFindings) * 100) : 0,
      severity_critical: severityCounts.critical,
      severity_high: severityCounts.high,
      severity_medium: severityCounts.medium,
      severity_low: severityCounts.low,
      severity_info: severityCounts.info,

      report_date: reportDate,
      custom_sections: engagement.customSections || [],

      // === Backward compat aliases (old UchiMATT&CK top-level names) ===
      engagement_name: engagement.name,
      client_name: engagement.client?.name || '',
      client_contact: engagement.client?.contactName || '',
      client_email: engagement.client?.contactEmail || '',
      start_date: startDate,
      end_date: endDate,

      team: (engagement.team || []).map(m => ({
        username: m.userId?.username || 'Desconocido',
        role: m.role
      }))
    },
    xmlInjections
  };
}

// ============================================================
// FUNCIÓN PRINCIPAL: generar informe DOCX
// ============================================================
async function generateReport(engagementId, templateId) {
  logger.info(`Generando informe para engagement: ${engagementId}`);

  // 1. Cargar el engagement
  const engagement = await Engagement.findById(engagementId)
    .populate('team.userId', 'username email role')
    .populate('createdBy', 'username');

  if (!engagement) {
    throw new Error('Engagement no encontrado');
  }

  // 2. Cargar findings ordenados
  const findings = await Finding.find({ engagementId })
    .populate('createdBy', 'username')
    .sort({ 'tacticRef.attackId': 1, 'techniqueRef.attackId': 1 });

  // 2b. Cargar definiciones de campos custom del engagement type
  let customFieldDefs = [];
  if (engagement.engagementType) {
    const engType = await EngagementType.findById(engagement.engagementType).lean();
    if (engType?.customFields?.length) {
      customFieldDefs = engType.customFields;
    }
  }
  const richtextCustomKeys = customFieldDefs
    .filter(d => d.fieldType === 'richtext')
    .map(d => d.key);

  // 3. Extraer todos los IDs de imagen de todos los campos HTML
  const allHtmlFields = ['redTeam.procedure', 'redTeam.commands',
    'blueTeam.detectionMethod', 'blueTeam.detectionGaps', 'recommendations'];
  const imageIds = [];

  for (const finding of findings) {
    for (const fieldPath of allHtmlFields) {
      const parts = fieldPath.split('.');
      let val = finding;
      for (const p of parts) val = val?.[p];
      if (val) imageIds.push(...extractImageIds(val));
    }
    // Extract images from richtext custom fields
    const cfValues = finding.customFields instanceof Map
      ? Object.fromEntries(finding.customFields)
      : (finding.customFields || {});
    for (const cfKey of richtextCustomKeys) {
      const html = cfValues[cfKey];
      if (html) imageIds.push(...extractImageIds(html));
    }
  }

  // 4. Cargar imágenes de MongoDB y construir mapa
  const imageDataMap = await buildImageDataMap(imageIds);
  logger.info(`Imágenes cargadas: ${Object.keys(imageDataMap).length} únicas de ${imageIds.length} referencias`);

  // 5. Cargar la plantilla
  let templateBuffer;

  if (templateId) {
    const template = await Template.findById(templateId);
    if (!template || !template.file) {
      throw new Error('Plantilla no encontrada o sin archivo');
    }
    templateBuffer = template.file;
  } else {
    const defaultTemplate = await Template.findOne({ isDefault: true });
    if (!defaultTemplate || !defaultTemplate.file) {
      throw new Error('No hay plantilla por defecto. Sube una plantilla primero.');
    }
    templateBuffer = defaultTemplate.file;
  }

  // 6. Preparar datos (con imageDataMap para OOXML)
  const { data, xmlInjections } = prepareReportData(engagement, findings, imageDataMap, customFieldDefs);

  // 7. Crear ImageModule para manejar {%image} en la plantilla
  const imageModule = new ImageModule({
    getImage(tagValue) {
      return tagValue?.data || tagValue;
    },
    getSize(imgBuffer, tagValue) {
      const dims = sizeOf(imgBuffer);
      const preset = tagValue?.widthPreset || 'large';
      const ratio = WIDTH_RATIOS[preset] || 1.0;
      const maxWidth = Math.round(TEXT_AREA_PX * ratio);
      let w = dims.width, h = dims.height;
      if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
      if (h > MAX_HEIGHT_PX) { w = Math.round(w * MAX_HEIGHT_PX / h); h = MAX_HEIGHT_PX; }
      return [w, h];
    },
    centered: true
  });

  // 8. Crear docxtemplater con ImageModule
  const zip = new PizZip(templateBuffer);

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
    modules: [imageModule]
  });

  // 9. Renderizar
  doc.render(data);

  // 10. Post-render: inyectar OOXML (texto rico formateado)
  const outputZip = doc.getZip();
  injectOoxmlIntoZip(outputZip, xmlInjections);

  // 10b. Asegurar Content_Types para imágenes (docxtemplater sobrescribe los
  //      cambios que ImageModule hace durante render)
  const ctFile = outputZip.file('[Content_Types].xml');
  if (ctFile) {
    let ct = ctFile.asText();
    if (!ct.includes('Extension="png"')) {
      ct = ct.replace('</Types>', '<Default Extension="png" ContentType="image/png"/></Types>');
    }
    if (!ct.includes('Extension="jpeg"') && !ct.includes('Extension="jpg"')) {
      ct = ct.replace('</Types>', '<Default Extension="jpeg" ContentType="image/jpeg"/></Types>');
    }
    outputZip.file('[Content_Types].xml', ct);
  }

  // 11. Generar buffer final
  const outputBuffer = outputZip.generate({
    type: 'nodebuffer',
    compression: 'DEFLATE'
  });

  logger.info(`Informe generado: ${outputBuffer.length} bytes, ${findings.length} findings`);

  return {
    buffer: outputBuffer,
    filename: `UchiMattack_${engagement.name.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.docx`,
    engagement: engagement.name,
    findingsCount: findings.length
  };
}

module.exports = { generateReport, prepareReportData, htmlToPlainText, processHtmlField };
