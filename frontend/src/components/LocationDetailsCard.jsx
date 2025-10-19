import React from 'react';
import './LocationCard.css';
import './LocationDetailsCard.css'; // Optional: for custom styles

const LocationDetailsCard = ({
  title,
  category,
  miniDescription,
  fullDescription,
  visitingTime,
  cost,
  googleMapsUrl,
  address,
  openingHours,
  reviews = [],
  distance,
  onRouteClick
}) => (
  <div className="location-details-card">
    <h2 style={{ margin: '0 0 0.5rem 0', color: '#2d3a4a' }}>{title}</h2>
    <div style={{ color: '#3b7ddd', fontWeight: 500, marginBottom: 4 }}>{category}{distance ? ` • ${distance}` : ''}</div>
    <div style={{ fontStyle: 'italic', color: '#5a6a7a', marginBottom: 8 ,gridColumn: '1 / span 2'}}>{miniDescription}</div>
    <div style={{ marginBottom: 10, gridColumn: '1 / span 2' }}>{fullDescription}</div>
    <div style={{ marginBottom: 6 }}><strong>Address:</strong> {address}</div>
    <div style={{ marginBottom: 6 }}><strong>Opening hours:</strong> {openingHours}</div>
    <div style={{ marginBottom: 6 }}><strong>Visiting time:</strong> {visitingTime}</div>
    <div style={{ marginBottom: 6 }}><strong>Cost:</strong> {cost}</div>
    <div style={{ marginBottom: 10 }}>
      <strong>Google Maps:</strong> <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">View location</a>
      {onRouteClick && (
        <button
          style={{ marginLeft: 12, marginTop: 12, padding: '6px 16px', background: '#3b7ddd', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 500 }}
          onClick={onRouteClick}
        >
          Take me to the location
        </button>
      )}
    </div>
    {reviews.length > 0 && (
      <div style={{ marginTop: 10 }}>
        <strong>Reviews:</strong>
        <ul style={{ paddingLeft: 18, margin: 0 }}>
          {reviews.map((r, i) => (
            <li key={i} style={{ marginBottom: 4 }}>
              <span style={{ fontWeight: 500 }}>{r.author}</span> <span style={{ color: '#f5b942' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> <span style={{ color: '#444' }}>{r.text}</span>
            </li>
          ))}
        </ul>
      </div>
    )}
  </div>
);

export default LocationDetailsCard;
