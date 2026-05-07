const ExcelJS = require('exceljs');

const HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1A3A5F' }
};

const WHITE_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' }
};

const STRIPE_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' }
};

const BORDER = {
  top: { style: 'thin', color: { argb: 'FFD5D9E0' } },
  left: { style: 'thin', color: { argb: 'FFD5D9E0' } },
  bottom: { style: 'thin', color: { argb: 'FFD5D9E0' } },
  right: { style: 'thin', color: { argb: 'FFD5D9E0' } }
};

function normalizeSheetName(name) {
  return String(name || 'Sheet1').slice(0, 31);
}

function isNumericColumn(column) {
  return column && column.kind === 'number';
}

function isGstinColumn(column) {
  return !!(column && /gstin/i.test(String(column.header || column.key || '')));
}

function formatDisplayValue(value, column) {
  if (value == null || value === '') return '';
  if (isNumericColumn(column)) {
    const number = Number(value) || 0;
    return number.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
  return String(value);
}

function getColumnPadding(column) {
  const label = String(column && (column.header || column.key || '')).toLowerCase();
  if (label === 'taxable value' || label === 'purchase value') return 7;
  return 5;
}

function getMinimumColumnWidth(column) {
  const label = String(column && (column.header || column.key || '')).toLowerCase();
  if (label === 'taxable value' || label === 'purchase value') return 18;
  if (isGstinColumn(column)) return 18;
  return 12;
}

function updateWidth(widthMap, columnIndex, value, column) {
  const displayLength = formatDisplayValue(value, column).length;
  widthMap[columnIndex] = Math.max(widthMap[columnIndex] || 0, displayLength);
}

function styleCell(cell, options) {
  const fill = options && options.fill ? options.fill : WHITE_FILL;
  const bold = !!(options && options.bold);
  const fontSize = options && options.fontSize ? options.fontSize : 11;
  const color = options && options.color ? options.color : 'FF111827';
  const horizontal = options && options.horizontal ? options.horizontal : 'left';

  cell.fill = fill;
  cell.font = { name: 'Calibri', size: fontSize, bold: bold, color: { argb: color } };
  cell.alignment = { vertical: 'middle', horizontal: horizontal, wrapText: false };
  if (!(options && options.skipBorder)) cell.border = BORDER;
}

function applyDataFormat(cell, column) {
  if (isNumericColumn(column)) {
    cell.numFmt = '#,##0.00';
    return;
  }
  if (isGstinColumn(column)) {
    cell.numFmt = '@';
  }
}

function normalizeCellValue(value, column) {
  if (isNumericColumn(column)) {
    if (value === '' || value == null) return 0;
    return Number(value) || 0;
  }
  if (value == null) return '';
  return String(value);
}

function applyAutoFit(worksheet, columns, rowIndexes) {
  columns.forEach((column, index) => {
    let maxLength = String(column.header || '').length;
    rowIndexes.forEach((rowIndex) => {
      const value = worksheet.getRow(rowIndex).getCell(index + 1).value;
      const length = formatDisplayValue(value, column).length;
      if (length > maxLength) maxLength = length;
    });
    worksheet.getColumn(index + 1).width = Math.max(getMinimumColumnWidth(column), maxLength + getColumnPadding(column));
  });
}

function applyTrackedWidths(worksheet, widthMap, maxColumnCount) {
  for (let index = 1; index <= maxColumnCount; index += 1) {
    const column = worksheet.getColumn(index);
    const config = column && column.__vyapaarColumnConfig ? column.__vyapaarColumnConfig : null;
    const padding = getColumnPadding(config);
    const minWidth = getMinimumColumnWidth(config);
    column.width = Math.max(minWidth, (widthMap[index] || 10) + padding);
  }
}

function normalizeFooterRows(definition) {
  if (definition && Array.isArray(definition.footerRows)) return definition.footerRows;
  if (definition && definition.footer && typeof definition.footer === 'object') return [definition.footer];
  return [];
}

function buildTabularSheet(workbook, sheetDef) {
  const columns = Array.isArray(sheetDef.columns) ? sheetDef.columns : [];
  const rows = Array.isArray(sheetDef.rows) ? sheetDef.rows : [];
  const columnCount = Math.max(columns.length, 1);
  const worksheet = workbook.addWorksheet(normalizeSheetName(sheetDef.name), {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: false }]
  });

  worksheet.properties.defaultRowHeight = 20;
  worksheet.pageSetup = { showGridLines: false };

  worksheet.mergeCells(1, 1, 1, columnCount);
  worksheet.getCell(1, 1).value = sheetDef.title || 'Register Export';
  styleCell(worksheet.getCell(1, 1), {
    bold: true,
    fontSize: 16,
    skipBorder: true
  });

  worksheet.mergeCells(2, 1, 2, columnCount);
  worksheet.getCell(2, 1).value = sheetDef.subtitle || '';
  styleCell(worksheet.getCell(2, 1), {
    fontSize: 10,
    color: 'FF4B5563',
    skipBorder: true
  });

  const headerRow = worksheet.getRow(3);
  columns.forEach((column, index) => {
    worksheet.getColumn(index + 1).__vyapaarColumnConfig = column;
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header || '';
    styleCell(cell, {
      bold: true,
      color: 'FFFFFFFF',
      fill: HEADER_FILL,
      horizontal: isNumericColumn(column) ? 'right' : 'left'
    });
  });

  const autoFitRows = [3];

  if (rows.length) {
    rows.forEach((rowData, rowIndex) => {
      const excelRow = worksheet.addRow(columns.map((column) => {
        const value = rowData && Object.prototype.hasOwnProperty.call(rowData, column.key) ? rowData[column.key] : '';
        return normalizeCellValue(value, column);
      }));
      const fill = rowIndex % 2 === 0 ? WHITE_FILL : STRIPE_FILL;
      columns.forEach((column, index) => {
        const cell = excelRow.getCell(index + 1);
        styleCell(cell, {
          fill: fill,
          horizontal: isNumericColumn(column) ? 'right' : 'left'
        });
        applyDataFormat(cell, column);
      });
      autoFitRows.push(excelRow.number);
    });
  } else {
    worksheet.mergeCells(4, 1, 4, columnCount);
    worksheet.getCell(4, 1).value = sheetDef.emptyText || 'No data available';
    styleCell(worksheet.getCell(4, 1), {
      fill: WHITE_FILL,
      color: 'FF6B7280',
      skipBorder: false
    });
    autoFitRows.push(4);
  }

  normalizeFooterRows(sheetDef).forEach((footerDef) => {
    const footerRow = worksheet.addRow(columns.map((column) => {
      const value = Object.prototype.hasOwnProperty.call(footerDef, column.key) ? footerDef[column.key] : '';
      if (isNumericColumn(column) && (value === '' || value == null)) return '';
      return normalizeCellValue(value, column);
    }));
    columns.forEach((column, index) => {
      const cell = footerRow.getCell(index + 1);
      styleCell(cell, {
        bold: true,
        fill: WHITE_FILL,
        horizontal: isNumericColumn(column) ? 'right' : 'left'
      });
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF1A3A5F' } },
        left: BORDER.left,
        bottom: BORDER.bottom,
        right: BORDER.right
      };
      if (cell.value !== '') applyDataFormat(cell, column);
    });
    autoFitRows.push(footerRow.number);
  });

  applyAutoFit(worksheet, columns, autoFitRows);
}

function buildSectionedSheet(workbook, sheetDef) {
  const sections = Array.isArray(sheetDef.sections) ? sheetDef.sections : [];
  const maxColumnCount = Math.max(1, sections.reduce((max, section) => {
    const sectionColumns = Array.isArray(section && section.columns) ? section.columns.length : 0;
    return Math.max(max, sectionColumns);
  }, 0));
  const worksheet = workbook.addWorksheet(normalizeSheetName(sheetDef.name), {
    views: [{ state: 'frozen', ySplit: 5, showGridLines: false }]
  });
  const widthMap = {};
  let currentRowIndex = 1;

  worksheet.properties.defaultRowHeight = 20;
  worksheet.pageSetup = { showGridLines: false };

  worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, maxColumnCount);
  worksheet.getCell(currentRowIndex, 1).value = sheetDef.title || 'Annual Register Summary';
  styleCell(worksheet.getCell(currentRowIndex, 1), {
    bold: true,
    fontSize: 16,
    skipBorder: true
  });
  currentRowIndex += 1;

  worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, maxColumnCount);
  worksheet.getCell(currentRowIndex, 1).value = sheetDef.subtitle || '';
  styleCell(worksheet.getCell(currentRowIndex, 1), {
    fontSize: 10,
    color: 'FF4B5563',
    skipBorder: true
  });
  currentRowIndex += 1;

  if (!sections.length) {
    worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, maxColumnCount);
    worksheet.getCell(currentRowIndex, 1).value = sheetDef.emptyText || 'No register data available';
    styleCell(worksheet.getCell(currentRowIndex, 1), {
      fill: WHITE_FILL,
      color: 'FF6B7280'
    });
    applyTrackedWidths(worksheet, widthMap, maxColumnCount);
    return;
  }

  sections.forEach((section, sectionIndex) => {
    const columns = Array.isArray(section.columns) ? section.columns : [];
    const rows = Array.isArray(section.rows) ? section.rows : [];
    const sectionColumnCount = Math.max(columns.length, 1);

    worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, maxColumnCount);
    worksheet.getCell(currentRowIndex, 1).value = section.title || ('Section ' + String(sectionIndex + 1));
    styleCell(worksheet.getCell(currentRowIndex, 1), {
      bold: true,
      fontSize: 13,
      skipBorder: true
    });
    currentRowIndex += 1;

    if (section.subtitle) {
      worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, maxColumnCount);
      worksheet.getCell(currentRowIndex, 1).value = section.subtitle;
      styleCell(worksheet.getCell(currentRowIndex, 1), {
        fontSize: 10,
        color: 'FF4B5563',
        skipBorder: true
      });
      currentRowIndex += 1;
    }

    const headerRow = worksheet.getRow(currentRowIndex);
    columns.forEach((column, index) => {
      worksheet.getColumn(index + 1).__vyapaarColumnConfig = column;
      const cell = headerRow.getCell(index + 1);
      cell.value = column.header || '';
      styleCell(cell, {
        bold: true,
        color: 'FFFFFFFF',
        fill: HEADER_FILL,
        horizontal: isNumericColumn(column) ? 'right' : 'left'
      });
      updateWidth(widthMap, index + 1, column.header || '', column);
    });
    currentRowIndex += 1;

    if (rows.length) {
      rows.forEach((rowData, rowIndex) => {
        const excelRow = worksheet.getRow(currentRowIndex);
        const fill = rowIndex % 2 === 0 ? WHITE_FILL : STRIPE_FILL;
        columns.forEach((column, index) => {
          const value = rowData && Object.prototype.hasOwnProperty.call(rowData, column.key) ? rowData[column.key] : '';
          const normalizedValue = normalizeCellValue(value, column);
          const cell = excelRow.getCell(index + 1);
          cell.value = normalizedValue;
          styleCell(cell, {
            fill: fill,
            horizontal: isNumericColumn(column) ? 'right' : 'left'
          });
          applyDataFormat(cell, column);
          updateWidth(widthMap, index + 1, normalizedValue, column);
        });
        currentRowIndex += 1;
      });
    } else {
      worksheet.mergeCells(currentRowIndex, 1, currentRowIndex, sectionColumnCount);
      worksheet.getCell(currentRowIndex, 1).value = section.emptyText || 'No data available';
      styleCell(worksheet.getCell(currentRowIndex, 1), {
        fill: WHITE_FILL,
        color: 'FF6B7280'
      });
      updateWidth(widthMap, 1, section.emptyText || 'No data available', { kind: 'text' });
      currentRowIndex += 1;
    }

    normalizeFooterRows(section).forEach((footerDef) => {
      const footerRow = worksheet.getRow(currentRowIndex);
      columns.forEach((column, index) => {
        const value = Object.prototype.hasOwnProperty.call(footerDef, column.key) ? footerDef[column.key] : '';
        let normalizedValue = '';
        if (!(isNumericColumn(column) && (value === '' || value == null))) {
          normalizedValue = normalizeCellValue(value, column);
        }
        const cell = footerRow.getCell(index + 1);
        cell.value = normalizedValue;
        styleCell(cell, {
          bold: true,
          fill: WHITE_FILL,
          horizontal: isNumericColumn(column) ? 'right' : 'left'
        });
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF1A3A5F' } },
          left: BORDER.left,
          bottom: BORDER.bottom,
          right: BORDER.right
        };
        if (cell.value !== '') applyDataFormat(cell, column);
        updateWidth(widthMap, index + 1, normalizedValue, column);
      });
      currentRowIndex += 1;
    });

    currentRowIndex += 1;
  });

  applyTrackedWidths(worksheet, widthMap, maxColumnCount);
}

function buildSheet(workbook, sheetDef) {
  if (sheetDef && Array.isArray(sheetDef.sections)) {
    return buildSectionedSheet(workbook, sheetDef);
  }
  return buildTabularSheet(workbook, sheetDef);
}

async function buildCaRegisterWorkbookBuffer(payload) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'VyapaarOS Pro';
  workbook.company = 'VyapaarOS';
  workbook.created = new Date();
  workbook.modified = new Date();

  const sheets = Array.isArray(payload && payload.sheets) ? payload.sheets : [];
  sheets.forEach((sheetDef) => buildSheet(workbook, sheetDef));

  return workbook.xlsx.writeBuffer();
}

module.exports = {
  buildCaRegisterWorkbookBuffer
};
