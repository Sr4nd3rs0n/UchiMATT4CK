/**
 * html2ooxml.js — Conversor HTML (Tiptap) → OOXML para docxtemplater
 *
 * Usa htmlparser2 para parsear HTML y genera cadenas OOXML (Office Open XML)
 * directamente, sin dependencia del paquete 'docx'.
 *
 * Compatible con la salida de Tiptap: p, h1-h6, strong/b, em/i, u, s/strike,
 * mark, ul/ol/li, pre/code, blockquote, table/thead/tbody/tr/th/td, br, hr.
 * Las etiquetas <img> se convierten a wp:inline drawings (OOXML).
 */

'use strict';

const { Parser } = require('htmlparser2');

// ── Constantes de imagen ──────────────────────────────────────────────────
const EMU_PER_PIXEL = 9525;
const TEXT_AREA_EMU = 5731200;   // 15.92 cm (A4 con márgenes de 2.54 cm)
const MAX_HEIGHT_EMU = 7200000;  // ~20 cm
const WIDTH_RATIOS = { small: 0.5, medium: 0.75, large: 1.0 };

// ── Utilidades ──────────────────────────────────────────────────────────────

const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

function escapeXml(text) {
  if (!text) return '';
  return text
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ── Dimensiones de imagen ─────────────────────────────────────────────────

function calculateImageEmu(naturalWidth, naturalHeight, widthPreset) {
  const ratio = WIDTH_RATIOS[widthPreset] || 1.0;
  const maxWidthEmu = Math.round(TEXT_AREA_EMU * ratio);

  const natWEmu = naturalWidth * EMU_PER_PIXEL;
  const natHEmu = naturalHeight * EMU_PER_PIXEL;

  let cx, cy;

  if (natWEmu <= maxWidthEmu) {
    cx = natWEmu;
    cy = natHEmu;
  } else {
    cx = maxWidthEmu;
    cy = Math.round(natHEmu * (maxWidthEmu / natWEmu));
  }

  if (cy > MAX_HEIGHT_EMU) {
    const scale = MAX_HEIGHT_EMU / cy;
    cy = MAX_HEIGHT_EMU;
    cx = Math.round(cx * scale);
  }

  return { cx, cy };
}

// ── Generador de OOXML drawing para imagen ────────────────────────────────

function buildImageDrawingXml(docPrId, placeholder, cx, cy) {
  return '<w:drawing>' +
    '<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ' +
    'distT="0" distB="0" distL="0" distR="0">' +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
    `<wp:docPr id="${docPrId}" name="Image ${docPrId}"/>` +
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
    '<a:graphic>' +
    '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic>' +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="Image ${docPrId}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${placeholder}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
    '</pic:pic>' +
    '</a:graphicData>' +
    '</a:graphic>' +
    '</wp:inline>' +
    '</w:drawing>';
}

// ── Conversor principal ─────────────────────────────────────────────────────

/**
 * @param {string} html
 * @param {Object} [options]
 * @param {Object} [options.imageDataMap]  — { imageId: { buffer, naturalWidth, naturalHeight, extension, contentType } }
 * @param {Object} [options.imageCounter]  — { value: number } mutable counter for docPr IDs
 * @returns {{ xml: string, imageRefs: Array<{ placeholder, imageId, buffer, extension, contentType }> }}
 */
function html2ooxml(html, options = {}) {
  const { imageDataMap = {}, imageCounter = { value: 10000 }, inlineImages = true } = options;
  const imageRefs = [];

  if (!html || typeof html !== 'string') return { xml: '', imageRefs };
  html = html.replace(INVALID_XML, '');

  if (!/<[^>]+>/.test(html)) {
    return {
      xml: `<w:p><w:r><w:t xml:space="preserve">${escapeXml(html)}</w:t></w:r></w:p>`,
      imageRefs
    };
  }

  html = html.replace(/\n/g, '<br>');

  const output = [];
  let currentRuns = [];
  let pProps = '';

  let fmt = {};
  const fmtStack = [];

  const listStack = [];
  const olCounters = [];

  let inCodeBlock = false;
  let inBlockquote = false;

  let inTable = false;
  let tableRows = [];
  let currentRow = [];
  let currentCell = [];
  let cellRuns = [];
  let inCell = false;
  let cellBold = false;

  // ── Helpers internos ────────────────────────────────────────────────────

  function buildRunXml(text) {
    if (!text && text !== ' ') return '';
    const items = [];
    if (fmt.bold || cellBold) items.push('<w:b/><w:bCs/>');
    if (fmt.italic) items.push('<w:i/><w:iCs/>');
    if (fmt.underline) items.push('<w:u w:val="single"/>');
    if (fmt.strike) items.push('<w:strike/>');
    if (fmt.highlight) items.push(`<w:highlight w:val="${fmt.highlight}"/>`);
    if (fmt.code || inCodeBlock) {
      items.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>');
      items.push('<w:sz w:val="20"/><w:szCs w:val="20"/>');
      if (inCodeBlock) {
        items.push('<w:color w:val="D4D4D4"/>');
      } else {
        items.push('<w:shd w:val="clear" w:color="auto" w:fill="E8E8E8"/>');
      }
    }
    const rPr = items.length ? `<w:rPr>${items.join('')}</w:rPr>` : '';
    return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  }

  function addRun(text) {
    if (!text) return;
    const run = buildRunXml(text);
    if (!run) return;
    if (inCell) {
      cellRuns.push(run);
    } else {
      currentRuns.push(run);
    }
  }

  function flushParagraph(overrideProps) {
    const props = overrideProps !== undefined ? overrideProps : pProps;
    if (inCell) {
      if (cellRuns.length > 0 || props) {
        currentCell.push(`<w:p>${props}${cellRuns.join('')}</w:p>`);
        cellRuns = [];
      }
    } else {
      if (currentRuns.length > 0 || props) {
        output.push(`<w:p>${props}${currentRuns.join('')}</w:p>`);
        currentRuns = [];
      }
    }
    pProps = '';
  }

  function pushFmt() { fmtStack.push({ ...fmt }); }
  function popFmt() { if (fmtStack.length) fmt = fmtStack.pop(); }

  function getCodeBlockPProps() {
    return '<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="2D2D2D"/>' +
           '<w:spacing w:before="0" w:after="0" w:line="260" w:lineRule="exact"/></w:pPr>';
  }

  function getBlockquotePProps() {
    return '<w:pPr><w:ind w:left="720"/>' +
           '<w:pBdr><w:left w:val="single" w:sz="18" w:space="6" w:color="CCCCCC"/></w:pBdr></w:pPr>';
  }

  function getListPProps() {
    if (listStack.length === 0) return '';
    const level = listStack.length;
    const indentTwips = level * 720;
    return `<w:pPr><w:ind w:left="${indentTwips}" w:hanging="360"/></w:pPr>`;
  }

  function buildTableXml() {
    if (tableRows.length === 0) return '';
    const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="AAAAAA"/>`)
      .join('');
    let xml = '<w:tbl>';
    xml += `<w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders><w:tblLook w:val="04A0"/></w:tblPr>`;
    for (const row of tableRows) {
      xml += '<w:tr>';
      for (const cell of row) {
        xml += '<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>';
        if (cell.length > 0) {
          xml += cell.join('');
        } else {
          xml += '<w:p/>';
        }
        xml += '</w:tc>';
      }
      xml += '</w:tr>';
    }
    xml += '</w:tbl>';
    return xml;
  }

  function handleImage(attribs) {
    const imgId = attribs.src;
    if (!imgId) return;

    const imgData = imageDataMap[imgId];
    if (!imgData) return;

    const widthPreset = parseWidthFromClass(attribs.class);
    const caption = attribs.alt || '';

    if (inlineImages) {
      flushParagraph();

      imageCounter.value++;
      const docPrId = imageCounter.value;
      const placeholder = `__UCHIMG_${docPrId}__`;

      const { cx, cy } = calculateImageEmu(
        imgData.naturalWidth,
        imgData.naturalHeight,
        widthPreset
      );

      const drawingXml = buildImageDrawingXml(docPrId, placeholder, cx, cy);

      output.push(
        '<w:p>' +
        '<w:pPr><w:jc w:val="center"/></w:pPr>' +
        `<w:r><w:rPr><w:noProof/></w:rPr>${drawingXml}</w:r>` +
        '</w:p>'
      );

      if (caption) {
        output.push(
          '<w:p>' +
          '<w:pPr><w:jc w:val="center"/></w:pPr>' +
          '<w:r><w:rPr><w:i/><w:iCs/><w:sz w:val="20"/><w:szCs w:val="20"/>' +
          '<w:color w:val="666666"/></w:rPr>' +
          `<w:t xml:space="preserve">${escapeXml(caption)}</w:t></w:r>` +
          '</w:p>'
        );
      }
    }

    imageRefs.push({
      imageId: imgId,
      buffer: imgData.buffer,
      extension: imgData.extension,
      contentType: imgData.contentType,
      widthPreset,
      caption,
      naturalWidth: imgData.naturalWidth,
      naturalHeight: imgData.naturalHeight
    });
  }

  function parseWidthFromClass(cls) {
    if (!cls) return 'large';
    if (cls.includes('img-small')) return 'small';
    if (cls.includes('img-medium')) return 'medium';
    return 'large';
  }

  // ── Parser SAX ──────────────────────────────────────────────────────────

  const parser = new Parser({
    onopentag(tag, attribs) {
      switch (tag) {
        case 'p':
        case 'div':
          if (inBlockquote) {
            pProps = getBlockquotePProps();
          }
          break;

        case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
          flushParagraph();
          const level = tag[1];
          pProps = `<w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr>`;
          break;
        }

        case 'strong': case 'b':
          pushFmt(); fmt = { ...fmt, bold: true }; break;
        case 'em': case 'i':
          pushFmt(); fmt = { ...fmt, italic: true }; break;
        case 'u':
          pushFmt(); fmt = { ...fmt, underline: true }; break;
        case 's': case 'strike': case 'del':
          pushFmt(); fmt = { ...fmt, strike: true }; break;
        case 'mark':
          pushFmt(); fmt = { ...fmt, highlight: 'yellow' }; break;

        case 'code':
          if (!inCodeBlock) {
            pushFmt(); fmt = { ...fmt, code: true };
          }
          break;

        case 'pre':
          flushParagraph();
          inCodeBlock = true;
          pProps = getCodeBlockPProps();
          pushFmt();
          fmt = { ...fmt, code: true };
          break;

        case 'br':
          if (inCodeBlock) {
            flushParagraph(getCodeBlockPProps());
          } else {
            const runs = inCell ? cellRuns : currentRuns;
            runs.push('<w:r><w:br/></w:r>');
          }
          break;

        case 'ul':
          flushParagraph();
          listStack.push('ul');
          break;
        case 'ol':
          flushParagraph();
          listStack.push('ol');
          olCounters.push(0);
          break;
        case 'li':
          if (listStack.length > 0 && listStack[listStack.length - 1] === 'ol') {
            olCounters[olCounters.length - 1]++;
          }
          pProps = getListPProps();
          if (listStack.length > 0) {
            const type = listStack[listStack.length - 1];
            const prefix = type === 'ol'
              ? `${olCounters[olCounters.length - 1]}. `
              : '•  ';
            addRun(prefix);
          }
          break;

        case 'blockquote':
          flushParagraph();
          inBlockquote = true;
          break;

        case 'table':
          flushParagraph();
          inTable = true;
          tableRows = [];
          break;
        case 'thead': case 'tbody': case 'tfoot':
          break;
        case 'tr':
          currentRow = [];
          break;
        case 'th':
          inCell = true;
          cellBold = true;
          currentCell = [];
          cellRuns = [];
          break;
        case 'td':
          inCell = true;
          cellBold = false;
          currentCell = [];
          cellRuns = [];
          break;

        case 'hr':
          flushParagraph();
          output.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr></w:pPr></w:p>');
          break;

        case 'a':
          if (attribs.href) {
            pushFmt();
            fmt = { ...fmt, underline: true };
          }
          break;

        case 'img':
          handleImage(attribs);
          break;
      }
    },

    ontext(text) {
      if (!text) return;
      addRun(text);
    },

    onclosetag(tag) {
      switch (tag) {
        case 'p': case 'div':
          flushParagraph();
          break;

        case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
          flushParagraph();
          break;

        case 'strong': case 'b':
        case 'em': case 'i':
        case 'u':
        case 's': case 'strike': case 'del':
        case 'mark':
          popFmt(); break;

        case 'code':
          if (!inCodeBlock) popFmt();
          break;

        case 'pre':
          flushParagraph();
          inCodeBlock = false;
          popFmt();
          break;

        case 'li':
          flushParagraph();
          break;

        case 'ul':
          listStack.pop();
          break;
        case 'ol':
          listStack.pop();
          olCounters.pop();
          break;

        case 'blockquote':
          inBlockquote = false;
          break;

        case 'th': case 'td':
          if (cellRuns.length > 0) {
            currentCell.push(`<w:p>${cellRuns.join('')}</w:p>`);
            cellRuns = [];
          }
          if (currentCell.length === 0) {
            currentCell.push('<w:p/>');
          }
          currentRow.push(currentCell);
          inCell = false;
          cellBold = false;
          break;
        case 'thead': case 'tbody': case 'tfoot':
          break;
        case 'tr':
          if (currentRow.length > 0) {
            tableRows.push(currentRow);
          }
          break;
        case 'table':
          inTable = false;
          inCell = false;
          const tblXml = buildTableXml();
          if (tblXml) output.push(tblXml);
          tableRows = [];
          break;

        case 'a':
          popFmt();
          break;
      }
    }
  }, { decodeEntities: true });

  parser.write(html);
  parser.end();

  flushParagraph();

  return { xml: output.join(''), imageRefs };
}

module.exports = html2ooxml;
