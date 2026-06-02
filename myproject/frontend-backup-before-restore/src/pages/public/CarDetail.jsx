import React from 'react';
import { useParams } from 'react-router-dom';

export default function CarDetail() {
  const { id } = useParams();
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold">Car Detail View</h1>
      <p className="text-gray-600 mt-2">Viewing vehicle ID: {id}</p>
      <div className="mt-8 p-4 bg-blue-50 border border-blue-100 rounded-xl text-blue-800">
        Full car details and lead form implementation coming soon.
      </div>
    </div>
  );
}
