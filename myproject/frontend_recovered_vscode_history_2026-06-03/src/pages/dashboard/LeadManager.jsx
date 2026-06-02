import React from 'react';

export default function LeadManager() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900">Lead Manager</h1>
      <p className="text-gray-600 mt-2">Track and respond to customer inquiries.</p>
      <div className="mt-10 overflow-hidden bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-20 text-center text-gray-400">
          No customer leads to display at the moment.
        </div>
      </div>
    </div>
  );
}
