import React, { useState } from 'react';
import './CategorySelector.css';

// Category icons mapping
const categoryIcons = {
  'Parks & Nature': '🌳',
  'Museums & Art': '🎨',
  'Religious Sites': '⛪',
  'Sports & Recreation': '⚽',
  'Shopping': '🛍️',
  'Restaurants': '🍽️',
  'Landmarks & Monuments': '🏛️',
  'Cultural Venues': '🎭',
  'Historic Districts': '🏰',
  'Historic Sites': '📜'
};

const CategorySelector = ({ onComplete, categories }) => {
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [step, setStep] = useState(1);

  const toggleCategory = (category) => {
    setSelectedCategories(prev => {
      if (prev.includes(category)) {
        return prev.filter(c => c !== category);
      } else {
        return [...prev, category];
      }
    });
  };

  const handleContinue = () => {
    if (step === 1 && selectedCategories.length > 0) {
      setStep(2);
    }
  };

  const handleFinish = () => {
    // Save to localStorage (persistent across sessions)
    try {
      localStorage.setItem('userFavoriteCategories', JSON.stringify(selectedCategories));
      localStorage.setItem('categorySelectionCompleted', 'true');
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
    onComplete(selectedCategories);
  };

  const handleSkip = () => {
    try {
      localStorage.setItem('categorySelectionCompleted', 'true');
    } catch (e) {}
    onComplete([]);
  };

  return (
    <div className="category-selector-overlay">
      <div className="category-selector-modal">
        {step === 1 ? (
          <>
            <div className="modal-header">
              <h2>🗺️ Welcome to CraiovaRoam!</h2>
              <p>Select your favorite categories to personalize your experience</p>
            </div>
            
            <div className="categories-grid">
              {categories.map(category => (
                <button
                  key={category}
                  className={`category-card ${selectedCategories.includes(category) ? 'selected' : ''}`}
                  onClick={() => toggleCategory(category)}
                >
                  <span className="category-icon">{categoryIcons[category] || '📍'}</span>
                  <span className="category-name">{category}</span>
                  {selectedCategories.includes(category) && (
                    <span className="check-mark">✓</span>
                  )}
                </button>
              ))}
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={handleSkip}>
                Skip for now
              </button>
              <button 
                className="btn-primary" 
                onClick={handleContinue}
                disabled={selectedCategories.length === 0}
              >
                Continue ({selectedCategories.length} selected)
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="modal-header">
              <h2>📊 Set Your Priorities</h2>
              <p>Drag to reorder your preferences (most important first)</p>
            </div>

            <div className="priority-list">
              {selectedCategories.map((category, index) => (
                <div key={category} className="priority-item">
                  <span className="priority-number">{index + 1}</span>
                  <span className="category-icon">{categoryIcons[category] || '📍'}</span>
                  <span className="category-name">{category}</span>
                  <div className="priority-controls">
                    {index > 0 && (
                      <button 
                        className="btn-move"
                        onClick={() => {
                          const newOrder = [...selectedCategories];
                          [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
                          setSelectedCategories(newOrder);
                        }}
                      >
                        ↑
                      </button>
                    )}
                    {index < selectedCategories.length - 1 && (
                      <button 
                        className="btn-move"
                        onClick={() => {
                          const newOrder = [...selectedCategories];
                          [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
                          setSelectedCategories(newOrder);
                        }}
                      >
                        ↓
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="info-box">
              <p>
                <strong>✨ What this means:</strong> Locations from your top categories will appear 
                as markers on the map. Other locations remain hidden until you explore nearby!
              </p>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setStep(1)}>
                ← Back
              </button>
              <button className="btn-primary" onClick={handleFinish}>
                Start Exploring! 🚀
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CategorySelector;
