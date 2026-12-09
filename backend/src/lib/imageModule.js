/**
 * imageModule.js — Módulo de imágenes para docxtemplater con soporte de bordes
 *
 * Basado en: https://github.com/pwndoc-ng/docxtemplater-image-module-pwndoc
 * Reemplaza docxtemplater-image-module-free para añadir:
 *  - Bordes configurables por color hex
 *  - Wrapper withoutBorder para logos/imágenes que no deben tener borde
 *  - Compatibilidad total con docxtemplater v3.x
 *  - IDs únicos por imagen para cumplir especificación OOXML
 *
 * Uso:
 *   const ImageModule = require('./imageModule');
 *   const imgModule = new ImageModule({
 *     getImage(tagValue) { ... },
 *     getSize(imgBuffer, tagValue) { ... },
 *     centered: false,
 *     border: '000000'  // hex color sin #, o null para sin borde
 *   });
 */

'use strict';

const templates = require('./imageTemplates');
const DocUtils = require('docxtemplater').DocUtils;

// Polyfill: convertPixelsToEmus
// 1 pixel (96 DPI) = 9525 EMU (English Metric Units, 1 inch = 914400 EMU)
if (!DocUtils.convertPixelsToEmus) {
  DocUtils.convertPixelsToEmus = function (pixel) {
    return Math.round(pixel * 9525);
  };
}

function isNaN(number) {
  return !(number === number);
}

const moduleName = 'open-xml-templating/docxtemplater-image-module';

function getInnerDocx({ part }) {
  return part;
}

class ImgManager {
  constructor(zip, filePath) {
    this.zip = zip;
    this.filePath = filePath;
    // Precalcular el relsPath una sola vez
    const dir = filePath.split('/').slice(0, -1).join('/');
    const basename = filePath.split('/').pop();
    this.relsPath = `${dir}/_rels/${basename}.rels`;
  }

  addImageRels(imageName, imgBuffer) {
    const file = this.zip.file(this.filePath);
    if (!file) return 1;

    // Guardar imagen en el zip
    this.zip.file(`word/media/${imageName}`, imgBuffer);

    // Leer contenido actual del rels (puede haber sido modificado por llamadas previas)
    let relsContent = '';
    const relsFile = this.zip.file(this.relsPath);
    if (relsFile) {
      relsContent = relsFile.asText();
    } else {
      relsContent = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    }

    // Generar nuevo rId (buscar el máximo actual)
    const matches = relsContent.match(/Id="rId(\d+)"/g) || [];
    let maxId = 0;
    for (const m of matches) {
      const id = parseInt(m.match(/rId(\d+)/)[1], 10);
      if (id > maxId) maxId = id;
    }
    const rId = maxId + 1;

    // Insertar relación de imagen
    const newRel = `<Relationship Id="rId${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${imageName}"/>`;
    relsContent = relsContent.replace('</Relationships>', `${newRel}</Relationships>`);
    this.zip.file(this.relsPath, relsContent);

    // Actualizar Content_Types si es necesario
    const contentTypesFile = this.zip.file('[Content_Types].xml');
    if (contentTypesFile) {
      let ct = contentTypesFile.asText();
      let changed = false;
      if (!ct.includes('Extension="png"')) {
        ct = ct.replace('</Types>', '<Default Extension="png" ContentType="image/png"/></Types>');
        changed = true;
      }
      if (!ct.includes('Extension="jpg"') && !ct.includes('Extension="jpeg"')) {
        ct = ct.replace('</Types>', '<Default Extension="jpeg" ContentType="image/jpeg"/></Types>');
        changed = true;
      }
      if (!ct.includes('Extension="gif"')) {
        ct = ct.replace('</Types>', '<Default Extension="gif" ContentType="image/gif"/></Types>');
        changed = true;
      }
      if (changed) {
        this.zip.file('[Content_Types].xml', ct);
      }
    }

    return rId;
  }
}

class ImageModule {
  constructor(options) {
    this.name = 'ImageModule';
    this.options = options || {};

    if (this.options.centered == null) this.options.centered = false;
    if (this.options.getImage == null) throw new Error('You should pass getImage');
    if (this.options.getSize == null) throw new Error('You should pass getSize');
    if (this.options.border && !/^[a-fA-F0-9]{6}$/.test(this.options.border)) {
      throw new Error('border option is incorrect (must be 6 hex chars without #)');
    }

    this.imageNumber = 1;
    this.docPrIdOffset = 100;
  }

  optionsTransformer(options, docxtemplater) {
    // IMPORTANTE: NO añadir .rels ni [Content_Types].xml a xmlFileNames.
    // Si se añaden, docxtemplater los procesa como plantillas XML y al final
    // del render los sobrescribe con la versión original en memoria, eliminando
    // las relaciones de imagen que addImageRels insertó durante el render.
    this.fileTypeConfig = docxtemplater.fileTypeConfig;
    this.fileType = docxtemplater.fileType;
    this.zip = docxtemplater.zip;

    // Buscar el ID más alto de docPr existente en la plantilla
    try {
      const docXml = docxtemplater.zip.files['word/document.xml']?.asText();
      if (docXml) {
        const idMatches = docXml.match(/\bid="(\d+)"/g) || [];
        let maxId = 0;
        for (const m of idMatches) {
          const id = parseInt(m.match(/"(\d+)"/)[1], 10);
          if (id > maxId) maxId = id;
        }
        this.docPrIdOffset = maxId + 100;
      }
    } catch {
      // usar offset por defecto
    }

    return options;
  }

  set(options) {
    if (options.zip) this.zip = options.zip;
    if (options.xmlDocuments) this.xmlDocuments = options.xmlDocuments;
  }

  parse(placeHolderContent) {
    const module = moduleName;
    const type = 'placeholder';

    if (this.options.setParser) {
      return this.options.setParser(placeHolderContent);
    }

    // %%image → centrada
    if (placeHolderContent.substring(0, 2) === '%%') {
      return { type, value: placeHolderContent.substr(2), module, centered: true };
    }
    // %image → normal
    if (placeHolderContent.substring(0, 1) === '%') {
      return { type, value: placeHolderContent.substr(1), module, centered: false };
    }
    return null;
  }

  postparse(parsed) {
    const expandTo = this.options.centered ? 'w:p' : 'w:t';
    const getInner = getInnerDocx;
    return DocUtils.traits.expandToOne(parsed, { moduleName, getInner, expandTo });
  }

  render(part, options) {
    if (!part.type === 'placeholder' || part.module !== moduleName) {
      return null;
    }

    const tagValue = options.scopeManager.getValue(part.value, { part });

    if (!tagValue) {
      return { value: this.fileTypeConfig.tagTextXml };
    } else if (typeof tagValue === 'object' && tagValue.rId != null) {
      return this.getRenderedPart(part, tagValue.rId, tagValue.sizePixel);
    }

    const imgManager = new ImgManager(
      this.zip,
      options.filePath
    );

    const imgBuffer = this.options.getImage(tagValue, part.value);
    if (!imgBuffer || imgBuffer.length === 0) {
      return { value: this.fileTypeConfig.tagTextXml };
    }

    const imgName = this.getNextImageName();
    const rId = imgManager.addImageRels(imgName, imgBuffer);
    const sizePixel = this.options.getSize(imgBuffer, tagValue, part.value);

    return this.getRenderedPart(part, rId, sizePixel);
  }

  resolve(part, options) {
    if (!part.type === 'placeholder' || part.module !== moduleName) {
      return null;
    }

    const value = options.scopeManager.getValue(part.value, { part });

    if (!value) {
      return { value: this.fileTypeConfig.tagTextXml };
    }

    const imgManager = new ImgManager(
      this.zip,
      options.filePath
    );

    return new Promise((resolve) => {
      const imgBuffer = this.options.getImage(value, part.value);
      resolve(imgBuffer);
    }).then((imgBuffer) => {
      const rId = imgManager.addImageRels(this.getNextImageName(), imgBuffer);
      return new Promise((resolve) => {
        const sizePixel = this.options.getSize(imgBuffer, value, part.value);
        resolve(sizePixel);
      }).then((sizePixel) => {
        return { rId, sizePixel };
      });
    });
  }

  getRenderedPart(part, rId, sizePixel) {
    if (isNaN(rId)) {
      throw new Error('rId is NaN, aborting');
    }

    const size = [
      DocUtils.convertPixelsToEmus(sizePixel[0]),
      DocUtils.convertPixelsToEmus(sizePixel[1])
    ];
    const centered = (this.options.centered || part.centered);
    const border = this.options.border || null;

    // ID único para cada imagen (evita corrupción OOXML por docPr id duplicados)
    const imageId = this.docPrIdOffset + this.imageNumber;

    let newText;
    if (centered) {
      newText = templates.getImageXmlCentered(rId, size, imageId);
    } else if (border) {
      newText = templates.getImageXmlBordered(rId, size, border, imageId);
    } else {
      newText = templates.getImageXml(rId, size, imageId);
    }

    return { value: newText };
  }

  getNextImageName() {
    const name = `img_gen_${Date.now()}_${this.imageNumber}.png`;
    this.imageNumber++;
    return name;
  }
}

/**
 * Wrapper para crear un ImageModule que NO aplica bordes a ciertas imágenes
 */
ImageModule.withoutBorder = function (options) {
  const opts = { ...options };
  delete opts.border;
  return new ImageModule(opts);
};

module.exports = ImageModule;
