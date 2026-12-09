// Middleware de sanitizacion de entrada
// Limpia todos los datos que llegan en el body de las peticiones
// antes de que lleguen a los controladores
// Protege contra XSS y NoSQL injection

const createDOMPurify = require('dompurify');
const { JSDOM } = require('jsdom');
const he = require('he');

// DOMPurify necesita un DOM virtual para funcionar en Node.js
// (en el navegador usaria el DOM real)
const window = new JSDOM('').window;
const DOMPurify = createDOMPurify(window);

// ============================================================
// sanitizeValue: limpia un valor individual segun su tipo
// ============================================================
function sanitizeValue(value, isRichText = false) {
  // Solo procesamos strings
  if (typeof value !== 'string') return value;

  if (isRichText) {
    // Para campos de texto enriquecido (Tiptap/HTML)
    // DOMPurify elimina tags peligrosos pero conserva los de formato
    return DOMPurify.sanitize(value, {
      ALLOWED_TAGS: [
        // Formato basico
        'p', 'br', 'strong', 'em', 'u', 's', 'sub', 'sup',
        // Listas
        'ul', 'ol', 'li',
        // Titulos
        'h1', 'h2', 'h3', 'h4',
        // Codigo
        'pre', 'code',
        // Tablas
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
        // Otros
        'blockquote', 'a', 'img'
      ],
      ALLOWED_ATTR: [
        'href', 'src', 'alt', 'class',
        'colspan', 'rowspan'
      ],
      // No permitimos javascript: en enlaces
      FORBID_ATTR: ['onerror', 'onclick', 'onload', 'onmouseover'],
      // No permitimos el protocolo javascript: en URLs
      ALLOW_DATA_ATTR: false
    });
  } else {
    // Para texto plano: escapamos TODO el HTML
    // he.encode() convierte < en &lt;, > en &gt;, etc.
    // Asi si alguien mete <script>alert('xss')</script>
    // se guarda como texto visible, no como codigo ejecutable
    return value.trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }
}

// ============================================================
// sanitizeObject: recorre un objeto recursivamente y limpia cada valor
// ============================================================
// Los campos que sabemos que son texto enriquecido se limpian con DOMPurify
// El resto se escapan completamente
const RICH_TEXT_FIELDS = ['procedure', 'recommendations', 'content', 'detectionGaps', 'commands', 'detectionMethod'];

function sanitizeObject(obj, parentKey = '') {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return sanitizeValue(obj, false);

  // Si es un array, sanitizamos cada elemento
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, parentKey));
  }

  // Si es un objeto, sanitizamos cada propiedad
  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    // ============================================================
    // PROTECCIoN CONTRA NoSQL INJECTION
    // ============================================================
    // MongoDB usa operadores que empiezan por $ (ej: $gt, $where, $regex)
    // Si un atacante envia { "username": { "$gt": "" } } podria
    // hacer que una query devuelva todos los usuarios
    // Rechazamos cualquier clave que empiece por $
    if (key.startsWith('$')) {
      continue;  // Ignoramos esta clave silenciosamente
    }

    // Determinamos si este campo es texto enriquecido
    const isRichText = RICH_TEXT_FIELDS.includes(key);

    if (typeof value === 'object' && value !== null) {
      // Recursion para objetos anidados (ej: redTeam.procedure)
      sanitized[key] = sanitizeObject(value, key);
    } else {
      sanitized[key] = sanitizeValue(value, isRichText);
    }
  }

  return sanitized;
}

// ============================================================
// Middleware Express: sanitiza req.body en cada peticion
// ============================================================
function inputSanitizer(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }

  // Tambien sanitizamos los parametros de la URL (req.params)
  // Ej: /api/findings/:id — el :id podria contener caracteres maliciosos
  if (req.params) {
    for (const [key, value] of Object.entries(req.params)) {
      if (typeof value === 'string') {
        req.params[key] = value.replace(/[<>"'`;()]/g, '');
      }
    }
  }

  // Sanitizamos query strings (req.query)
  // Ej: /api/techniques?tactic=TA0001
  if (req.query) {
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === 'string') {
        req.query[key] = value.replace(/[<>"'`;()]/g, '');
      }
    }
  }

  next();
}

module.exports = inputSanitizer;