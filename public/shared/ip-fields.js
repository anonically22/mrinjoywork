export const IP_FIELDS = {
  patent: [
    { key: 'inventors', label: 'Inventor(s)', type: 'text', required: true },
    {
      key: 'filing_route',
      label: 'Filing route',
      type: 'select',
      options: ['provisional', 'complete', 'PCT national phase'],
      required: true
    },
    { key: 'priority_date', label: 'Priority date', type: 'date' },
    { key: 'field_of_invention', label: 'Field of invention', type: 'text' },
    {
      key: 'pct_application_no',
      label: 'PCT application number',
      type: 'text',
      showIf: { filing_route: 'PCT national phase' }
    }
  ],
  trademark: [
    {
      key: 'mark_type',
      label: 'Mark type',
      type: 'select',
      options: ['word', 'logo', 'composite', 'sound', 'other'],
      required: true
    },
    {
      key: 'classes',
      label: 'Classes (comma separated, e.g. 9, 42)',
      type: 'text',
      required: true
    },
    { key: 'goods_services', label: 'Goods and services', type: 'textarea' },
    { key: 'claimed_use_date', label: 'Date of first use claimed', type: 'date' },
    { key: 'is_convention', label: 'Convention priority claimed', type: 'checkbox' }
  ],
  design: [
    { key: 'article_name', label: 'Article name', type: 'text', required: true },
    { key: 'design_class', label: 'Design class', type: 'text' },
    { key: 'proprietor', label: 'Proprietor / designer', type: 'text', required: true },
    { key: 'number_of_views', label: 'Number of views', type: 'number' }
  ],
  copyright: [
    {
      key: 'work_type',
      label: 'Type of work',
      type: 'select',
      options: [
        'literary',
        'artistic',
        'musical',
        'dramatic',
        'cinematograph',
        'sound recording',
        'software',
        'other'
      ],
      required: true
    },
    { key: 'author_name', label: 'Author name', type: 'text', required: true },
    {
      key: 'author_death_date',
      label: 'Author date of death',
      type: 'date',
      help: 'Needed to calculate term expiry'
    },
    { key: 'publication_date', label: 'Publication date', type: 'date' },
    { key: 'is_work_for_hire', label: 'Work made for hire', type: 'checkbox' }
  ],
  gi: [
    { key: 'product_category', label: 'Product category', type: 'text', required: true },
    { key: 'state', label: 'State / region', type: 'text', required: true },
    { key: 'applicant_association', label: 'Applicant association', type: 'text' },
    { key: 'geographical_area', label: 'Geographical area', type: 'textarea' }
  ]
};

export function isFieldVisible(field, data) {
  if (!field.showIf) return true;
  const source = data && typeof data === 'object' ? data : {};
  for (const [depKey, expectedVal] of Object.entries(field.showIf)) {
    if (source[depKey] !== expectedVal) {
      return false;
    }
  }
  return true;
}

function isIsoCalendarDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateTypeData(ipType, rawInput) {
  const fields = IP_FIELDS[ipType];
  if (!fields) {
    return {
      ok: false,
      field: 'ip_type',
      message: `Unknown IP type: ${ipType}`
    };
  }

  const input = rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)
    ? rawInput
    : {};

  const cleaned = {};

  for (const field of fields) {
    if (!isFieldVisible(field, input)) {
      continue;
    }

    const raw = input[field.key];

    if (field.type === 'checkbox') {
      const boolVal = Boolean(raw);
      if (field.required && !boolVal) {
        return {
          ok: false,
          field: field.key,
          message: `${field.label} (${field.key}) is required.`
        };
      }
      cleaned[field.key] = boolVal;
      continue;
    }

    if (field.type === 'number') {
      if (raw === undefined || raw === null || String(raw).trim() === '') {
        if (field.required) {
          return {
            ok: false,
            field: field.key,
            message: `${field.label} (${field.key}) is required.`
          };
        }
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) {
        return {
          ok: false,
          field: field.key,
          message: `${field.label} (${field.key}) must be a valid non-negative number.`
        };
      }
      cleaned[field.key] = num;
      continue;
    }

    const strVal = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
    if (!strVal) {
      if (field.required) {
        return {
          ok: false,
          field: field.key,
          message: `${field.label} (${field.key}) is required.`
        };
      }
      continue;
    }

    if (field.type === 'select') {
      if (!field.options.includes(strVal)) {
        return {
          ok: false,
          field: field.key,
          message: `Invalid value for ${field.key}: must be one of ${field.options.join(', ')}.`
        };
      }
      cleaned[field.key] = strVal;
      continue;
    }

    if (field.type === 'date') {
      if (!isIsoCalendarDate(strVal)) {
        return {
          ok: false,
          field: field.key,
          message: `${field.label} (${field.key}) must be a valid YYYY-MM-DD date.`
        };
      }
      cleaned[field.key] = strVal;
      continue;
    }

    cleaned[field.key] = strVal;
  }

  return { ok: true, data: cleaned };
}
