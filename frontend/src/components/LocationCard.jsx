import React from 'react';
import './LocationCard.css'; // Optional: for custom styles


const LocationCard = ({ title, miniDescription, distance }) => {
  return (
    <div className="location-card">
      <span className="location-card__title">{title}</span>
      <span className="location-card__distance">{distance}</span>
      <span className="location-card__mini-description">{miniDescription}</span>
    </div>
  );
};

export default LocationCard;
