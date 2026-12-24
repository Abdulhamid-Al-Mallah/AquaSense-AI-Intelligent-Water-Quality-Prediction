import React from 'react';

// Previous/Next controls shared by the batch table and the audit log
export const Pagination = ({ page, pageSize, totalItems, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const buttonStyle =
    'px-3 py-1.5 border border-slate-200 rounded-md bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <span>
        Showing {firstItem}–{Math.min(page * pageSize, totalItems)} of {totalItems}
      </span>
      <div className="flex items-center space-x-2">
        <button type="button" className={buttonStyle} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button type="button" className={buttonStyle} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
};
