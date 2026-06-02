import React from 'react';
import { useParams } from 'react-router-dom';

export default function AdPreview() {
  const { id } = useParams();
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Ad Preview</h1>
      <p className="text-gray-600 mt-2">Previewing ad for listing: {id}</p>
      <div className="mt-8 p-6 bg-white border border-gray-200 rounded-2xl shadow-sm">
        <div className="animate-pulse flex space-y-4 flex-col">
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded w-5/6"></div>
        </div>
      </div>
    </div>
  );
}
