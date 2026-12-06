import { IP_FIELDS, isFieldVisible } from '../../shared/ip-fields.js';

export function IpTypeFieldsForm({ ipType, values, onChange, idPrefix = 'td' }) {
  const fields = IP_FIELDS[ipType] || [];
  if (fields.length === 0) return null;

  function setField(key, val) {
    onChange({ ...(values || {}), [key]: val });
  }

  return (
    <div className="space-y-4 pt-2 border-t border-ui">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">
        {ipType} Specific Details
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((field) => {
          if (!isFieldVisible(field, values)) return null;
          const inputId = `${idPrefix}-${field.key}`;
          const val = values?.[field.key];

          if (field.type === 'checkbox') {
            return (
              <div key={field.key} className="sm:col-span-2 pt-1">
                <label
                  htmlFor={inputId}
                  className="inline-flex items-center gap-2.5 text-sm text-parchment cursor-pointer"
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) => setField(field.key, e.target.checked)}
                    className="h-4 w-4 accent-gold"
                  />
                  <span>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                </label>
                {field.help && <p className="text-xs text-muted mt-1">{field.help}</p>}
              </div>
            );
          }

          const spanClass = field.type === 'textarea' ? 'sm:col-span-2' : '';

          return (
            <div key={field.key} className={spanClass}>
              <label htmlFor={inputId} className="label-eyebrow">
                {field.label}
                {field.required ? ' *' : ''}
              </label>

              {field.type === 'select' && (
                <select
                  id={inputId}
                  required={Boolean(field.required)}
                  value={val || ''}
                  onChange={(e) => setField(field.key, e.target.value)}
                  className="input-editorial"
                >
                  <option value="">Select...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {field.type === 'textarea' && (
                <textarea
                  id={inputId}
                  rows={3}
                  required={Boolean(field.required)}
                  value={val || ''}
                  onChange={(e) => setField(field.key, e.target.value)}
                  className="input-editorial"
                />
              )}

              {field.type !== 'select' && field.type !== 'textarea' && (
                <input
                  id={inputId}
                  type={field.type}
                  required={Boolean(field.required)}
                  value={val ?? ''}
                  onChange={(e) => setField(field.key, e.target.value)}
                  className="input-editorial"
                />
              )}

              {field.help && <p className="text-xs text-muted mt-1">{field.help}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
