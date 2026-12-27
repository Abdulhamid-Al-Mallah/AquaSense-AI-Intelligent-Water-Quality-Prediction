// Reads a CSV file of water samples, including files saved by Excel with ";" and decimal commas

const COLUMNS = [
  { key: 'timestamp', pattern: /^(timestamp|date|sample date)/ },
  { key: 'location', pattern: /^(location|station|site|sampling)/ },
  { key: 'alkalinity', pattern: /^(total )?alkalinity/ },
  { key: 'ph', label: 'pH', pattern: /^ph\b/ },
  { key: 'turbidity', label: 'Turbidity', pattern: /^turbidity/ },
  { key: 'temperature', label: 'Temperature', pattern: /^temp/ },
  { key: 'do', label: 'Dissolved oxygen (DO)', pattern: /^(do\b|dissolved)/ },
  { key: 'bod', label: 'BOD', pattern: /^(bod|bio)/ },
  { key: 'lead', label: 'Lead', pattern: /^lead/ },
  { key: 'mercury', label: 'Mercury', pattern: /^mercury/ },
  { key: 'arsenic', label: 'Arsenic', pattern: /^arsenic/ }
];

// Splits text into rows of cells. A quoted cell may contain the separator, a quote or a line break.
function splitRows(text, separator) {
  const rows = [];
  let row = [];
  let cell = '';
  let isQuoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value !== '')) rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (isQuoted) {
      if (character !== '"') cell += character;
      else if (text[index + 1] === '"') {
        cell += '"';
        index++;
      } else isQuoted = false;
    } else if (character === '"' && cell.trim() === '') {
      cell = '';
      isQuoted = true;
    } else if (character === separator) endCell();
    else if (character === '\n') endRow();
    else cell += character;
  }
  endRow();
  return rows;
}

function findSeparator(headerLine) {
  const count = (separator) => headerLine.split(separator).length;
  return [',', ';', '\t'].reduce((best, separator) => (count(separator) > count(best) ? separator : best));
}

// Missing or non-numeric values stay null, so the server rejects the row and says why
function readNumber(text, hasDecimalComma) {
  const normalized = hasDecimalComma ? text.replace(',', '.') : text;
  return normalized === '' || Number.isNaN(Number(normalized)) ? null : Number(normalized);
}

export function parseSamplesCsv(fileText) {
  const text = fileText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const separator = findSeparator(text.split('\n')[0]);
  const [headers = [], ...rows] = splitRows(text, separator);
  if (rows.length === 0) throw new Error('The file must contain a header row and at least one sample.');

  const names = headers.map((header) => header.toLowerCase());
  const positions = COLUMNS.map((column) => ({ ...column, index: names.findIndex((name) => column.pattern.test(name)) }));
  const missing = positions.filter(({ label, index }) => label && index === -1).map(({ label }) => label);
  if (missing.length > 0) throw new Error(`These columns are missing: ${missing.join(', ')}.`);

  return rows.map((cells) => {
    const sample = { location: 'Imported Station' };
    for (const { key, index } of positions) {
      const value = cells[index] ?? '';
      if (key === 'location' || key === 'timestamp') {
        if (value) sample[key] = value;
      } else if (index !== -1) {
        sample[key] = readNumber(value, separator !== ',');
      }
    }
    return sample;
  });
}
