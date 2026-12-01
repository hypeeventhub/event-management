function readCsvRecords(text) {
  const records = [];
  let lineNumber = 1;
  let rowNumber = 1;
  let cells = [];
  let cell = "";
  let quote = "unquoted";
  let malformed = false;

  function finishRecord() {
    if (malformed || cells.length > 0 || cell.trim() !== "" || quote !== "unquoted") {
      records.push({ rowNumber, cells: [...cells, cell], malformed: malformed || quote === "open" });
    }
    cells = [];
    cell = "";
    quote = "unquoted";
    malformed = false;
  }

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === "\r" || character === "\n") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      lineNumber += 1;
      if (quote === "open" && !malformed) {
        cell += "\n";
      } else {
        finishRecord();
        rowNumber = lineNumber;
      }
    } else if (!malformed && character === '"') {
      if (quote === "open") {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quote = "closed";
        }
      } else if (quote === "unquoted" && cell.trim() === "") {
        cell = "";
        quote = "open";
      } else {
        malformed = true;
      }
    } else if (!malformed && character === "," && quote !== "open") {
      cells.push(cell);
      cell = "";
      quote = "unquoted";
    } else if (!malformed && quote === "closed") {
      malformed = character !== " " && character !== "\t";
    } else if (!malformed) {
      cell += character;
    }
  }

  finishRecord();
  return records;
}

export function parseAttendeeCsv(text) {
  const [header, ...records] = readCsvRecords(text.replace(/^\uFEFF/, ""));
  const columns = header?.cells.map((cell) => cell.trim().toLowerCase()) || [];
  const fullNameIndex = columns.indexOf("fullname");
  const emailIndex = columns.indexOf("email");
  const rows = [];
  const errors = [];

  if (header?.malformed || columns.length !== 2 || fullNameIndex < 0 || emailIndex < 0) {
    return {
      rows,
      errors: [{ row_number: header?.rowNumber ?? 1, message: 'Use the CSV headers "fullname,email".' }],
    };
  }

  for (const { rowNumber, cells, malformed } of records) {
    if (malformed || cells.length !== columns.length) {
      errors.push({ row_number: rowNumber, message: "This row must have two CSV fields. Put names containing a comma in double quotes." });
      continue;
    }

    const fullName = cells[fullNameIndex];
    const comma = fullName.indexOf(",");
    const lastName = comma < 0 ? "" : fullName.slice(0, comma).trim();
    const firstName = comma < 0 ? "" : fullName.slice(comma + 1).trim();

    if (!firstName || !lastName || /[\r\n]/.test(fullName)) {
      errors.push({ row_number: rowNumber, message: "Enter a name in Last name, First name format." });
      continue;
    }

    rows.push({
      row_number: rowNumber,
      first_name: firstName,
      last_name: lastName,
      email: cells[emailIndex].trim().toLowerCase(),
    });
  }

  return { rows, errors };
}
