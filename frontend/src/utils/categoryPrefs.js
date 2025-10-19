const CATEGORY_PREFS_KEY = 'craiova_category_preferences';

export const saveCategoryPrefs = (orderedCategories) => {
  try {
    localStorage.setItem(CATEGORY_PREFS_KEY, JSON.stringify(orderedCategories));
    return true;
  } catch (error) {
    console.error('Error saving category preferences:', error);
    return false;
  }
};

export const loadCategoryPrefs = () => {
  try {
    const saved = localStorage.getItem(CATEGORY_PREFS_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error('Error loading category preferences:', error);
    return null;
  }
};

export const resetCategoryPrefs = () => {
  try {
    localStorage.removeItem(CATEGORY_PREFS_KEY);
    return true;
  } catch (error) {
    console.error('Error resetting category preferences:', error);
    return false;
  }
};
