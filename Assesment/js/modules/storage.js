/**
 * Storage Utility Module (ES6 Module)
 * Swan Solution Pvt. Ltd. - Hotel Management System
 * 
 * Provides safe, robust wrappers around localStorage with error handling,
 * JSON serialization, and CRUD helper methods.
 */

export const STORAGE_KEYS = {
  GUESTS: 'swan_hotel_guests_records',
  SETTINGS: 'swan_hotel_settings'
};

/**
 * Safely retrieve an item from localStorage and parse as JSON
 * @param {string} key 
 * @param {*} defaultValue 
 * @returns {*}
 */
export function getItem(key, defaultValue = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === undefined) {
      return defaultValue;
    }
    return JSON.parse(raw);
  } catch (error) {
    console.error(`[StorageModule] Error reading key "${key}":`, error);
    return defaultValue;
  }
}

/**
 * Safely serialize and store an item in localStorage
 * @param {string} key 
 * @param {*} value 
 * @returns {boolean} True if write was successful
 */
export function setItem(key, value) {
  try {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    return true;
  } catch (error) {
    if (error.name === 'QuotaExceededError') {
      console.error('[StorageModule] LocalStorage quota exceeded!', error);
      alert('Local storage limit exceeded. Please clear some records.');
    } else {
      console.error(`[StorageModule] Error writing key "${key}":`, error);
    }
    return false;
  }
}

/**
 * Remove a specific key from localStorage
 * @param {string} key 
 * @returns {boolean}
 */
export function removeItem(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error(`[StorageModule] Error removing key "${key}":`, error);
    return false;
  }
}

/**
 * Clear all hotel system records
 */
export function clearAll() {
  try {
    removeItem(STORAGE_KEYS.GUESTS);
    return true;
  } catch (error) {
    console.error('[StorageModule] Error clearing storage:', error);
    return false;
  }
}

/**
 * Fetch all registered guest records
 * @returns {Array<Object>}
 */
export function getGuests() {
  const records = getItem(STORAGE_KEYS.GUESTS, []);
  return Array.isArray(records) ? records : [];
}

/**
 * Save all guest records
 * @param {Array<Object>} guestsList 
 * @returns {boolean}
 */
export function saveGuests(guestsList) {
  return setItem(STORAGE_KEYS.GUESTS, guestsList);
}

/**
 * Add a single new guest registration
 * @param {Object} guestData 
 * @returns {boolean}
 */
export function addGuest(guestData) {
  const guests = getGuests();
  guests.unshift(guestData); // Add latest at top
  return saveGuests(guests);
}

/**
 * Remove a single guest record by ID
 * @param {string} id 
 * @returns {boolean}
 */
export function deleteGuest(id) {
  const guests = getGuests();
  const filtered = guests.filter(guest => guest.id !== id);
  if (filtered.length !== guests.length) {
    return saveGuests(filtered);
  }
  return false;
}

/**
 * Find guest by ID
 * @param {string} id 
 * @returns {Object|null}
 */
export function findGuestById(id) {
  const guests = getGuests();
  return guests.find(g => g.id === id) || null;
}
