import React from 'react';
import { Link } from 'react-router-dom';

export const stationPath = (name) => `/station?name=${encodeURIComponent(name)}`;

export const StationLink = ({ name, className = 'font-bold text-slate-900 hover:underline', children }) => (
  <Link to={stationPath(name)} className={className}>
    {children || name}
  </Link>
);
