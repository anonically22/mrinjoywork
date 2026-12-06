function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIsoParts(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

export function formatIsoParts(y, m, d) {
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

export function addYears(iso, years) {
  const p = parseIsoParts(iso);
  if (!p) return null;
  const targetYear = p.y + years;
  const maxDay = daysInMonth(targetYear, p.m);
  return formatIsoParts(targetYear, p.m, Math.min(p.d, maxDay));
}

export function addMonths(iso, months) {
  const p = parseIsoParts(iso);
  if (!p) return null;
  const totalMonths = p.y * 12 + (p.m - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  return formatIsoParts(targetYear, targetMonth, Math.min(p.d, maxDay));
}

function prefixLabel(label, verifiedOn) {
  return verifiedOn ? label : `(unverified rule) ${label}`;
}

/**
 * Pure deadline computation from a case row and an ip_types rule row.
 * Returns { deadlines: Array<{ kind, due_date, label }>, markers: string[] }.
 */
export function computeDeadlines(caseRow, ipTypeRow) {
  if (!caseRow || !ipTypeRow) {
    return { deadlines: [], markers: [] };
  }

  const verifiedOn = ipTypeRow.verified_on || null;
  const typeData = caseRow.type_data && typeof caseRow.type_data === 'object'
    ? caseRow.type_data
    : {};

  let baseDate = null;
  let termExpiry = null;

  if (ipTypeRow.term_basis === 'from_filing') {
    baseDate = caseRow.application_date || null;
    if (!baseDate) {
      return { deadlines: [], markers: ['Needs application date'] };
    }
    if (ipTypeRow.term_years != null) {
      termExpiry = addYears(baseDate, Number(ipTypeRow.term_years));
    }
  } else if (ipTypeRow.term_basis === 'from_registration') {
    baseDate = caseRow.grant_date || null;
    if (!baseDate) {
      return { deadlines: [], markers: ['Needs grant / registration date'] };
    }
    if (ipTypeRow.term_years != null) {
      termExpiry = addYears(baseDate, Number(ipTypeRow.term_years));
    }
  } else if (ipTypeRow.term_basis === 'author_life_plus') {
    const deathDate = typeData.author_death_date || null;
    const parsedDeath = parseIsoParts(deathDate);
    if (!parsedDeath) {
      return { deadlines: [], markers: ['Needs author death date'] };
    }
    const plusYears = Number(ipTypeRow.author_life_plus_years || 0);
    // Copyright term runs from 1 Jan of next year + author_life_plus_years - 1 day
    // which equals 31 Dec of (deathYear + author_life_plus_years).
    termExpiry = `${parsedDeath.y + plusYears}-12-31`;
    baseDate = deathDate;
  }

  if (!termExpiry) {
    return { deadlines: [], markers: [] };
  }

  const deadlines = [];

  // 1. Renewal window opens
  if (Number(ipTypeRow.window_before_months) > 0) {
    const winDate = addMonths(termExpiry, -Number(ipTypeRow.window_before_months));
    if (winDate) {
      deadlines.push({
        kind: 'renewal_window_opens',
        due_date: winDate,
        label: prefixLabel('Renewal window opens', verifiedOn)
      });
    }
  }

  // 2. Patent annual fees from annual_fee_from_year to term end
  if (
    ipTypeRow.renewal_kind === 'annual_fee' &&
    ipTypeRow.annual_fee_from_year != null &&
    ipTypeRow.term_years != null
  ) {
    const fromYr = Number(ipTypeRow.annual_fee_from_year);
    const maxYr = Number(ipTypeRow.max_total_years || ipTypeRow.term_years);
    for (let yr = fromYr; yr <= maxYr; yr++) {
      const feeDate = addYears(baseDate, yr - 1);
      if (feeDate) {
        deadlines.push({
          kind: 'annual_fee_due',
          due_date: feeDate,
          label: prefixLabel(`Annual fee due (Year ${yr})`, verifiedOn)
        });
      }
    }
  }

  // 3. Initial term expiry
  deadlines.push({
    kind: 'term_expiry',
    due_date: termExpiry,
    label: prefixLabel('Term expiry', verifiedOn)
  });

  // 4. Grace ends
  if (Number(ipTypeRow.grace_after_months) > 0) {
    const graceDate = addMonths(termExpiry, Number(ipTypeRow.grace_after_months));
    if (graceDate) {
      deadlines.push({
        kind: 'grace_ends',
        due_date: graceDate,
        label: prefixLabel('Grace period ends', verifiedOn)
      });
    }
  }

  // 5. Subsequent renewal / extension due after first term
  if (
    (ipTypeRow.renewal_kind === 'term_renewal' || ipTypeRow.renewal_kind === 'extension') &&
    Number(ipTypeRow.renewal_period_years) > 0
  ) {
    const period = Number(ipTypeRow.renewal_period_years);
    const termYears = Number(ipTypeRow.term_years || 0);
    const maxTotal = ipTypeRow.max_total_years != null ? Number(ipTypeRow.max_total_years) : null;

    let nextRenewalDate = null;
    if (maxTotal === null) {
      nextRenewalDate = addYears(termExpiry, period);
    } else if (termYears < maxTotal) {
      const cappedYears = Math.min(termYears + period, maxTotal);
      nextRenewalDate = addYears(baseDate, cappedYears);
    }

    if (nextRenewalDate) {
      const renewalLabel =
        ipTypeRow.renewal_kind === 'extension'
          ? `Extension renewal due (${period} yrs)`
          : `Term renewal due (${period} yrs)`;
      deadlines.push({
        kind: 'renewal_due',
        due_date: nextRenewalDate,
        label: prefixLabel(renewalLabel, verifiedOn)
      });
    }
  }

  deadlines.sort((a, b) => a.due_date.localeCompare(b.due_date));
  return { deadlines, markers: [] };
}
