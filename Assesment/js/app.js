/**
 * Main Application Script for Hotel Guest Registration (index.html)
 * Module: JavaScript Essentials and Advanced
 * Swan Solution Pvt. Ltd.
 */

import { CustomerFormHandler } from './modules/CustomerFormHandler.js';
import { getGuests } from './modules/storage.js';

document.addEventListener('DOMContentLoaded', () => {
  // Initialize CustomerFormHandler with event delegation and real-time validation
  const formHandler = new CustomerFormHandler('#guestRegistrationForm', {
    messageContainerId: '#formAlertBox'
  });

  // Update navbar guest count badge
  const updateBadge = () => {
    const badge = document.getElementById('navbarGuestCountBadge');
    if (badge) {
      const count = getGuests().length;
      badge.textContent = `${count} Registered`;
    }
  };
  updateBadge();

  // Listen for registration events
  window.addEventListener('guestRegistered', () => {
    updateBadge();
  });

  // Expose to window for testing / debugging if needed
  window.formHandler = formHandler;
});
