import React, { useState, useEffect, useRef } from 'react';
import './CategorySelector.css';

// Enhanced category icons mapping with better emojis
const categoryIcons = {
  'Parks & Nature': '🌳',
  'Museums & Art': '🎨',
  'Religious Sites': '⛪',
  'Sports & Recreation': '⚽',
  'Restaurants': '🍽',
  'Landmarks & Monuments': '🏛',
  'Cultural Venues': '🎭',
  'Historic Districts': '🏰',
  'Historic Sites': '📜'
};

const CategorySelector = ({ onComplete }) => {
  const [availableCategories, setAvailableCategories] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const dragItemRef = useRef(null);
  const dragNodeRef = useRef(null);

  useEffect(() => {
    // Load categories from locations.json
    const loadCategories = async () => {
      try {
        const response = await fetch('/locations.json');
        const data = await response.json();
        
        // Extract unique categories from the attractions
        const categories = [...new Set(
          data.craiova_attractions.map(attraction => attraction.category)
        )].filter(Boolean);
        
        setAvailableCategories(categories);
        setIsLoading(false);
      } catch (error) {
        console.error('Error loading categories:', error);
        // Fallback categories
        setAvailableCategories([
          'Parks & Nature',
          'Museums & Art',
          'Religious Sites',
          'Sports & Recreation',
          'Historical Sites',
          'Shopping & Markets'
        ]);
        setIsLoading(false);
      }
    };

    loadCategories();
  }, []);

  const handleAvailableClick = (category) => {
    setSelectedCategories([...selectedCategories, category]);
    setAvailableCategories(availableCategories.filter(cat => cat !== category));
  };

  const handleSelectedClick = (category) => {
    setSelectedCategories([
      category,
      ...selectedCategories.filter(cat => cat !== category)
    ]);
  };

  const handleRemove = (category, e) => {
    e.stopPropagation();
    setSelectedCategories(selectedCategories.filter(cat => cat !== category));
    setAvailableCategories([...availableCategories, category]);
  };

  // Drag and Drop handlers
  const handleDragStart = (e, index) => {
    dragItemRef.current = index;
    dragNodeRef.current = e.target;
    dragNodeRef.current.addEventListener('dragend', handleDragEnd);
    
    setTimeout(() => {
      setDraggedItem(index);
    }, 0);
  };

  const handleDragEnter = (e, index) => {
    e.preventDefault();
    if (dragItemRef.current !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    const dragIndex = dragItemRef.current;
    
    if (dragIndex !== null && dragIndex !== dropIndex) {
      const newSelected = [...selectedCategories];
      const draggedCategory = newSelected[dragIndex];
      newSelected.splice(dragIndex, 1);
      newSelected.splice(dropIndex, 0, draggedCategory);
      setSelectedCategories(newSelected);
    }
    
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverIndex(null);
    dragItemRef.current = null;
    if (dragNodeRef.current) {
      dragNodeRef.current.removeEventListener('dragend', handleDragEnd);
      dragNodeRef.current = null;
    }
  };

  const handleSave = () => {
    if (selectedCategories.length > 0) {
      onComplete(selectedCategories);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && selectedCategories.length > 0) {
      handleSave();
    }
  };

  const getCategoryIcon = (category) => {
    return categoryIcons[category] || categoryIcons['default'];
  };

  if (isLoading) {
    return (
      <div className="category-selector-overlay">
        <div className="category-selector-card">
          <div className="loading">Loading categories...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="category-selector-overlay" onKeyDown={handleKeyDown}>
      <div className="category-selector-card">
        <div className="category-header">
          <h2>✨ Choose Your Interests</h2>
          <p className="category-subtitle">
            Select and arrange categories to personalize your Craiova experience
          </p>
        </div>

        <div className="category-content">
          {/* Selected Categories Section */}
          <div className="category-section">
            <div className="section-header">
              <h3 className="section-title">
                {selectedCategories.length === 0 ? '📝 Your List' : `✅ Your List (${selectedCategories.length})`}
              </h3>
              {selectedCategories.length > 0 && (
                <span className="drag-hint">↕️ Drag to reorder</span>
              )}
            </div>
            
            {selectedCategories.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">�</div>
                <p className="empty-text">Click categories below to add them</p>
              </div>
            ) : (
              <div className="selected-list">
                {selectedCategories.map((category, index) => (
                  <div
                    key={category}
                    draggable
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragEnter={(e) => handleDragEnter(e, index)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, index)}
                    className={`selected-item ${draggedItem === index ? 'dragging' : ''} ${dragOverIndex === index ? 'drag-over' : ''}`}
                    onClick={() => handleSelectedClick(category)}
                  >
                    <div className="item-drag-handle">⋮⋮</div>
                    <div className="item-icon">{getCategoryIcon(category)}</div>
                    <div className="item-content">
                      <span className="item-text">{category}</span>
                      <span className="item-hint">Click to move to top</span>
                    </div>
                    <span className="item-position">#{index + 1}</span>
                    <button
                      className="item-remove"
                      onClick={(e) => handleRemove(category, e)}
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Available Categories Section */}
          {availableCategories.length > 0 && (
            <div className="category-section">
              <h3 className="section-title">🎯 Available Categories</h3>
              <div className="available-grid">
                {availableCategories.map((category) => (
                  <button
                    key={category}
                    onClick={() => handleAvailableClick(category)}
                    className="available-item"
                  >
                    <div className="available-icon">{getCategoryIcon(category)}</div>
                    <span className="available-text">{category}</span>
                    <div className="add-circle">+</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="category-footer">
          <button
            onClick={handleSave}
            disabled={selectedCategories.length === 0}
            className="save-btn"
          >
            {selectedCategories.length === 0 
              ? 'Select at least one category' 
              : `Continue with ${selectedCategories.length} ${selectedCategories.length === 1 ? 'category' : 'categories'} →`
            }
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategorySelector;
