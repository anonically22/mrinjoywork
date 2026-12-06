export function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  onRowClick,
  emptyTitle = 'Nothing here yet',
  emptySubtitle = ''
}) {
  if (!rows || rows.length === 0) {
    return (
      <div className="bg-surface border border-ui p-10 text-center">
        <p className="font-display text-xl text-parchment">{emptyTitle}</p>
        {emptySubtitle && <p className="text-sm text-muted mt-1">{emptySubtitle}</p>}
      </div>
    );
  }

  return (
    <div className="bg-surface border border-ui overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-ui bg-stone/60">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 font-mono text-[10px] uppercase tracking-[0.15em] text-muted font-medium whitespace-nowrap ${
                  col.className || ''
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ui">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={
                onRowClick
                  ? 'hover:bg-stone/50 cursor-pointer transition-colors'
                  : 'hover:bg-stone/30 transition-colors'
              }
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3.5 text-sm text-parchment align-middle ${
                    col.cellClassName || ''
                  }`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
